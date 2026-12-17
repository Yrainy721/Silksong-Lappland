using System;
using System.IO;
using System.Reflection;
using System.Collections.Generic;
using BepInEx;
using UnityEngine;

// Visual only: ground PNG and aerial PNG share the exact same rect, pivot and UVs.
// No animation events, control hooks, time changes, colliders, save or settings writes.
[BepInPlugin("local.lappland.air","Lappland Air","0.5.2")]
[BepInDependency("Stitchwork")]
[DefaultExecutionOrder(31100)]
public sealed class LapplandAir : BaseUnityPlugin {
    private sealed class Entry {
        public string key;
        public int w,h,x,y;
        public byte[] png;
        public Texture2D tex;
    }
    Func<IReadOnlyList<string>> paths;
    IReadOnlyList<string> lastPaths;
    string current;
    readonly Dictionary<string,Entry> entries = new Dictionary<string,Entry>(StringComparer.OrdinalIgnoreCase);
    readonly Queue<Entry> warm = new Queue<Entry>();
    readonly Dictionary<string,Entry[]> returns = new Dictionary<string,Entry[]>(StringComparer.OrdinalIgnoreCase);
    string lastCell;
    int phase=-2; // -2 idle, -1 in sprint, 0..2 easing out (one step per distinct cell)
    int returnCount;
    MaterialPropertyBlock saved,work;
    MeshRenderer applied;
    Texture2D painted;
    int main,flashAmount,flashColor,desaturation;
    HeroController hero;
    tk2dSprite sprite;
    MeshRenderer mesh;
    bool stopped;
    void Awake(){
        try{
            main=Shader.PropertyToID("_MainTex");
            flashAmount=Shader.PropertyToID("_FlashAmount");
            flashColor=Shader.PropertyToID("_FlashColor");
            desaturation=Shader.PropertyToID("_HeroDesaturation");
            work=new MaterialPropertyBlock();saved=new MaterialPropertyBlock();
            var type=Type.GetType("Stitchwork.Packs.PackManager, Stitchwork",true);
            paths=(Func<IReadOnlyList<string>>)Delegate.CreateDelegate(typeof(Func<IReadOnlyList<string>>),
                  type.GetProperty("ActivePackPaths",BindingFlags.Static|BindingFlags.Public).GetGetMethod());
            Logger.LogInfo("Lappland Air visual selector ready");
        }catch(Exception e){StopVisuals(e);}
    }
    void StopVisuals(Exception e){
        stopped=true;
        Release();
        Logger.LogWarning("Keeping static skin. "+e.GetType().Name+" "+e.Message);
    }
    void Restore(){
        if(applied && painted){
            applied.GetPropertyBlock(work);
            if(work.GetTexture(main)==painted){
                // SpriteFlash writes during the life of a cel, including a final
                // zero that it will not repeat. Keep the *current* game values.
                if(work.HasFloat(flashAmount))saved.SetFloat(flashAmount,work.GetFloat(flashAmount));
                if(work.HasColor(flashColor))saved.SetColor(flashColor,work.GetColor(flashColor));
                if(work.HasFloat(desaturation))saved.SetFloat(desaturation,work.GetFloat(desaturation));
                applied.SetPropertyBlock(saved.isEmpty?null:saved);
            }
        }
        applied=null;painted=null;
    }
    void Release(){
        Restore();
        foreach(var e in entries.Values)if(e.tex)Destroy(e.tex);
        entries.Clear();returns.Clear();returnCount=0;warm.Clear();current=null;ResetSprint();
    }
    void OnDisable(){Release();lastPaths=null;hero=null;sprite=null;mesh=null;}
    // Index owned assets only, and only when exactly one matching pack is active.
    void Select(){
        var active=paths();
        if(object.ReferenceEquals(lastPaths,active))return;
        lastPaths=active;string next=null;
        for(int i=0;i<active.Count;i++){
            var p=active[i].TrimEnd('/','\\');
            if(!p.EndsWith("Stitchwork",StringComparison.OrdinalIgnoreCase))continue;
            string slug=Path.GetFileName(Path.GetDirectoryName(p));
            if(slug!="Lappland_Default" && slug!="Lappland_ElegantOmen")continue;
            if(next!=null){next=null;break;}
            next=Path.Combine(p,"LapplandAir-052.bin");
            if(!File.Exists(next))next=Path.Combine(p,"LapplandAir-051.bin");
            if(!File.Exists(next))next=Path.Combine(p,"LapplandAir-050.bin");
        }
        if(current==next)return;
        Release();
        if(next==null||!File.Exists(next))return;
        if(new FileInfo(next).Length>48*1024*1024)throw new InvalidDataException("Asset size");
        using(var r=new BinaryReader(File.OpenRead(next))){
            if(r.ReadUInt32()!=0x3541504c)throw new InvalidDataException("Invalid LPA5 header");
            int count=r.ReadInt32();
            if(count<1||count>500)throw new InvalidDataException("Index size");
            for(int i=0;i<count;i++){
                var e=new Entry();
                e.key=System.Text.Encoding.UTF8.GetString(r.ReadBytes(r.ReadUInt16()));
                e.w=r.ReadUInt16();e.h=r.ReadUInt16();e.x=r.ReadUInt16();e.y=r.ReadUInt16();
                int n=r.ReadInt32();
                if(n<32||n>1048576||e.w>768||e.h>768||e.x>=e.w||e.y>=e.h)throw new InvalidDataException("Image size");
                e.png=r.ReadBytes(n);
                if(e.png.Length!=n||e.png[0]!=137||e.png[1]!=80||e.png[2]!=78||e.png[3]!=71||
                   Big(e.png,16)!=e.w||Big(e.png,20)!=e.h)throw new InvalidDataException("PNG header");
                if(e.key.Length==0)throw new InvalidDataException("Missing name");
                if(e.key[0]=='~'){
                    if(e.key.Length<4||e.key[2]!=':'||e.key[1]<'0'||e.key[1]>'2')throw new InvalidDataException("Return index");
                    string baseKey=e.key.Substring(3);
                    Entry[] bank;
                    if(!returns.TryGetValue(baseKey,out bank))returns.Add(baseKey,bank=new Entry[3]);
                    bank[e.key[1]-'0']=e;
                    returnCount++;
                }
                entries.Add(e.key,e);warm.Enqueue(e);
            }
            if(r.BaseStream.Position!=r.BaseStream.Length)throw new InvalidDataException("Asset length");
        }
        current=next;
        Logger.LogInfo("Visual variants ready: "+(entries.Count-returnCount)+" / "+Path.GetFileName(Path.GetDirectoryName(Path.GetDirectoryName(next)))+" / sprint return: "+returnCount);
    }
    static int Big(byte[] p,int i){return p[i]<<24|p[i+1]<<16|p[i+2]<<8|p[i+3];}
    Texture2D Decode(Entry e){
        if(!e.tex){
            e.tex=new Texture2D(2,2,TextureFormat.RGBA32,false);
            e.tex.name="Lappland Air "+e.key;
            e.tex.wrapMode=TextureWrapMode.Clamp;
            e.tex.hideFlags=HideFlags.HideAndDontSave;
            if(e.png==null||!ImageConversion.LoadImage(e.tex,e.png,true))throw new InvalidDataException("Texture load");
            e.png=null;
        }
        return e.tex;
    }
    public static bool InAir(HeroControllerStates c){
        return c!=null && !c.onGround && !c.wallSliding && !c.wallClinging && !c.wallScrambling
            && !c.swimming && !c.transitioning && !c.dead && !c.hazardDeath && !c.hazardRespawning;
    }
    void ResetSprint(){lastCell=null;phase=-2;}
    bool IsSprint(string cell){
        const StringComparison mode=StringComparison.OrdinalIgnoreCase;
        return cell.EndsWith("#Sprint Air",mode)||cell.EndsWith("#Sprint Air Loop",mode)
            ||cell.EndsWith("#Sprint Air Short",mode)||cell.EndsWith("#Air Dash",mode)
            ||(cell.EndsWith("#Shuttlecock",mode)&&current!=null&&current.EndsWith("Air-052.bin",mode));
    }
    // Follow the current tk2d frame. Holding a frame, hitstop and slow time
    // cannot advance the transition. Attacks, landings and interrupts cancel it.
    bool Resolve(string cell,out Entry e){
        Entry[] bank;
        if(!String.Equals(cell,lastCell,StringComparison.OrdinalIgnoreCase)){
            lastCell=cell;
            if(returnCount>0&&IsSprint(cell))phase=-1;
            else if(phase>=-1&&phase<2&&returns.TryGetValue(cell,out bank)&&bank[phase+1]!=null)phase++;
            else phase=-2;
        }
        if(phase>=0&&returns.TryGetValue(cell,out bank)){
            e=bank[phase];
            return e!=null;
        }
        return entries.TryGetValue(cell,out e);
    }
    // Exposed so an isolated renderer in the QA installation can exercise the same branch.
    public bool Draw(tk2dSprite source,MeshRenderer output,bool airborne){
        if(!airborne||stopped||entries.Count==0||!source||!output||!output.enabled||!output.gameObject.activeInHierarchy){
            ResetSprint();Restore();return false;
        }
        var def=source.CurrentSprite;
        if(def==null||def.name==null||def.positions==null||def.positions.Length!=4){
            ResetSprint();Restore();return false;
        }
        Entry e;
        if(!Resolve(def.name,out e)){Restore();return false;}
        var mat=output.sharedMaterial;
        Texture original=mat && mat.HasProperty(main)?mat.GetTexture(main):null;
        if(!original||original.width!=e.w||original.height!=e.h){Restore();return false;}
        float x=10000,y=10000;
        for(int i=0;i<4;i++){var v=def.positions[i];x=Mathf.Min(x,v.x);y=Mathf.Min(y,v.y);}
        if(Mathf.Abs(x*64+e.x)>.55f||Mathf.Abs(y*64+e.y)>.55f){Restore();return false;}
        if(applied==output && painted && painted==e.tex){
            output.GetPropertyBlock(work);
            if(work.GetTexture(main)==painted)return true;
        }
        Restore();
        output.GetPropertyBlock(saved);
        if(saved.GetTexture(main))return false;
        output.GetPropertyBlock(work);
        var replacement=Decode(e);
        replacement.filterMode=original.filterMode;
        work.SetTexture(main,replacement);
        output.SetPropertyBlock(work);
        applied=output;painted=replacement;
        return true;
    }
    void LateUpdate(){
        if(stopped)return;
        try{
            Select();
            if(warm.Count>0)Decode(warm.Dequeue());
            var h=HeroController.UnsafeInstance;
            if(!h||!h.isActiveAndEnabled||entries.Count==0){ResetSprint();Restore();return;}
            if(h!=hero||!sprite||!mesh){
                ResetSprint();Restore();hero=h;
                sprite=h.GetComponent<tk2dSprite>();mesh=h.GetComponent<MeshRenderer>();
            }
            Draw(sprite,mesh,InAir(h.cState));
        }catch(Exception e){StopVisuals(e);}
    }
}
