using System;
using System.Collections.Generic;
using System.IO;
using System.Reflection;
using BepInEx;
using UnityEngine;
using UnityEngine.SceneManagement;

// All assets shipped here are derived from the supplied player rig. On composite
// frames keep the game's foreground in view by addressing its own tk2d layer.
// No animator, FSM, original sprite definition, event or player state is edited.
[BepInPlugin("local.lappland.lace","Lappland Lace","0.5.7")]
[BepInDependency("Stitchwork")]
[DefaultExecutionOrder(31600)]
public sealed class LapplandLace : BaseUnityPlugin {
    const string FileName="LapplandLace-057.bin";
    const string SceneName="Abyss_Cocoon";
    class Slot {
        public string native;
        public int dx,dy,w,h;
        public Texture2D tex;
        public Sprite arm;
    }
    readonly Dictionary<string,Slot> slots=new Dictionary<string,Slot>(StringComparer.Ordinal);
    readonly Dictionary<string,int> nativeIds=new Dictionary<string,int>(StringComparer.Ordinal);
    Func<IReadOnlyList<string>> paths;
    IReadOnlyList<string> previous;
    tk2dSprite actor,under;
    MeshRenderer body,stock,layer;
    SpriteRenderer hand;
    tk2dSpriteCollectionData bank;
    int sceneId=-1;
    bool failed;
    void Awake(){
        try{
            var type=Type.GetType("Stitchwork.Packs.PackManager, Stitchwork",true);
            paths=(Func<IReadOnlyList<string>>)Delegate.CreateDelegate(typeof(Func<IReadOnlyList<string>>),
                type.GetProperty("ActivePackPaths",BindingFlags.Static|BindingFlags.Public).GetGetMethod());
            SceneManager.sceneLoaded+=Loaded;
            SceneManager.sceneUnloaded+=Unloaded;
            Loaded(SceneManager.GetActiveScene(),LoadSceneMode.Single);
        }catch(Exception e){Fail(e);}
    }
    void Loaded(Scene scene,LoadSceneMode mode){
        if(!String.Equals(scene.name,SceneName,StringComparison.OrdinalIgnoreCase)||!scene.isLoaded)return;
        try{
            Drop();
            foreach(var root in scene.GetRootGameObjects()){
                if(root.name!="Boss Control")continue;
                Transform t=root.transform.Find("Superjump Sequence/Hornet Dummy");
                if(!t)continue;
                actor=t.GetComponent<tk2dSprite>();
                body=t.GetComponent<MeshRenderer>();
                var child=t.Find("Lace Dummy");
                stock=child?child.GetComponent<MeshRenderer>():null;
                sceneId=scene.handle;
                break;
            }
            if(!actor||!body)Logger.LogWarning("Abyss foreground not present in this scene build");
        }catch(Exception e){Fail(e);}
    }
    void Unloaded(Scene scene){if(scene.handle==sceneId)Drop();}
    void LateUpdate(){
        if(failed||!actor)return;
        try{Draw(actor,body,stock);}
        catch(Exception e){Fail(e);}
    }
    void Fail(Exception e){
        failed=true;
        Drop();
        Logger.LogWarning("Foreground disabled: "+e.GetType().Name+" "+e.Message);
    }
    void Hide(){
        if(layer)layer.enabled=false;
        if(hand)hand.enabled=false;
    }
    void Release(){
        Hide();
        if(under)Destroy(under.gameObject);
        if(hand)Destroy(hand.gameObject);
        under=null;layer=null;hand=null;bank=null;
        nativeIds.Clear();
        foreach(var s in slots.Values){
            if(s.arm)Destroy(s.arm);
            if(s.tex)Destroy(s.tex);
        }
        slots.Clear();
    }
    public void Drop(){
        Release();actor=null;body=null;stock=null;previous=null;sceneId=-1;
    }
    void OnDisable(){
        SceneManager.sceneLoaded-=Loaded;
        SceneManager.sceneUnloaded-=Unloaded;
        Drop();
    }
    void Select(){
        var active=paths();
        if(object.ReferenceEquals(active,previous))return;
        previous=active;
        Release();
        string file=null;
        for(int i=0;i<active.Count;i++){
            string root=active[i].TrimEnd('/','\\');
            if(Path.GetFileName(root)!="Stitchwork")continue;
            string slug=Path.GetFileName(Path.GetDirectoryName(root));
            if(slug!="Lappland_Default"&&slug!="Lappland_ElegantOmen")continue;
            if(file!=null)return;
            file=Path.Combine(root,FileName);
        }
        if(file==null||!File.Exists(file))return;
        using(var r=new BinaryReader(File.OpenRead(file))){
            if(r.BaseStream.Length>4096*1024||r.ReadUInt32()!=0x37354c4c)throw new InvalidDataException("Layer header");
            int count=r.ReadInt32();
            if(count<1||count>80)throw new InvalidDataException("Layer count");
            for(int i=0;i<count;i++){
                var s=new Slot();
                string name=System.Text.Encoding.ASCII.GetString(r.ReadBytes(r.ReadByte()));
                int number=r.ReadByte();
                s.native=number==255?"ll_superjump_start_lace":"LL_superjump_Lace_over"+number.ToString("D4");
                s.dx=r.ReadInt16();s.dy=r.ReadInt16();
                s.w=r.ReadUInt16();s.h=r.ReadUInt16();
                int len=r.ReadInt32();
                if(name.Length<5||(number>9&&number!=255)||Math.Abs(s.dx)>48||Math.Abs(s.dy)>48||
                    s.w<40||s.h<40||s.w>512||s.h>512||len<64||len>100000)throw new InvalidDataException("Foreground entry");
                slots.Add(name,s);
                var bytes=r.ReadBytes(len);
                if(bytes.Length!=len||bytes[0]!=137||BitConverter.ToUInt32(bytes,16)!=0x00010000||
                    BitConverter.ToUInt32(bytes,20)!=0x40010000)throw new InvalidDataException("Foreground PNG");
                s.tex=new Texture2D(2,2,TextureFormat.RGBA32,false);
                s.tex.wrapMode=TextureWrapMode.Clamp;s.tex.filterMode=FilterMode.Bilinear;
                if(!s.tex.LoadImage(bytes,true)||s.tex.width!=256||s.tex.height!=320)throw new InvalidDataException("Arm texture");
                s.arm=Sprite.Create(s.tex,new Rect(0,0,256,320),new Vector2(.5f,.5f),64f,0,SpriteMeshType.FullRect);
                s.arm.name="Lappland sleeve "+i;
            }
            if(r.BaseStream.Position!=r.BaseStream.Length)throw new InvalidDataException("Layer data length");
        }
        Logger.LogInfo("Carry poses ready: "+slots.Count);
    }
    static GameObject Child(tk2dSprite src,string label){
        var g=new GameObject(label);
        g.layer=src.gameObject.layer;g.transform.SetParent(src.transform,false);
        return g;
    }
    // Also used by the title-only renderer regression test.
    public bool Draw(tk2dSprite src,MeshRenderer main,MeshRenderer native){
        if(failed||!src||!main){Hide();return false;}
        Select();
        if(slots.Count==0||!main.enabled||!main.gameObject.activeInHierarchy){Hide();return false;}
        var def=src.CurrentSprite;
        string name=def!=null?def.name:null;
        int suffix=name==null?-1:name.IndexOf("#Hornet ",StringComparison.Ordinal);
        Slot s;
        if(suffix<1||!slots.TryGetValue(name.Substring(0,suffix),out s)){Hide();return false;}
        var mat=main.sharedMaterial;
        var tex=mat?mat.mainTexture:null;
        if(!tex||tex.width!=s.w||tex.height!=s.h){Hide();return false;}
        // Stitchwork can point the hero at a synthetic one-frame collection.
        // The scene's separate charge layer stays on the original library.
        var stockSprite=native?native.GetComponent<tk2dSprite>():null;
        var col=stockSprite?stockSprite.Collection:src.Collection;
        if(!col){Hide();return false;}
        if(col!=bank){
            nativeIds.Clear();bank=col;
            for(int i=0;i<col.spriteDefinitions.Length;i++){
                var v=col.spriteDefinitions[i];
                if(v!=null&&v.name!=null&&(v.name=="ll_superjump_start_lace"||v.name.StartsWith("LL_superjump_Lace_over",StringComparison.Ordinal)))
                    nativeIds[v.name]=i;
            }
        }
        int id;
        if(!nativeIds.TryGetValue(s.native,out id))throw new InvalidDataException("Missing stock foreground "+s.native+" in "+col.spriteCollectionName+" ("+col.spriteDefinitions.Length+")");
        if(!under){
            var g=Child(src,"Lappland carry foreground");
            under=tk2dSprite.AddComponent(g,col,id);
            layer=g.GetComponent<MeshRenderer>();
            var arm=Child(src,"Lappland carry sleeve");
            hand=arm.AddComponent<SpriteRenderer>();
            arm.transform.localPosition=new Vector3(0,0,-.004f);
        }
        bool hasForeground=native&&native.enabled&&native.gameObject.activeInHierarchy;
        if(under.Collection!=col||under.spriteId!=id)under.SetSprite(col,id);
        under.transform.localPosition=new Vector3(s.dx/64f,-s.dy/64f,-.002f);
        layer.sortingLayerID=hand.sortingLayerID=main.sortingLayerID;
        layer.sortingOrder=hand.sortingOrder=main.sortingOrder;
        hand.sprite=s.arm;
        hand.color=under.color=src.color;
        layer.enabled=!hasForeground;
        hand.enabled=true;
        return true;
    }
}
