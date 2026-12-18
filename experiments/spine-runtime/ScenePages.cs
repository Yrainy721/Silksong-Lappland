// Cached pages for non-skeletal sprites observed in the 0.5.11 control.
// Attach only after Stitchwork has resolved its own overrides. Before a reload
// release only the frames we own. All event and timing fields stay untouched.
using System;
using System.IO;
using System.Reflection;
using System.Collections.Generic;
using HarmonyLib;
using UnityEngine;
namespace Lappland.Live {
    internal sealed class ScenePages : IDisposable {
        sealed class Entry {
            internal string collection,sprite,name;
            internal int page,x,y,w,h,px,py;
            internal int number;
        }
        struct Mapping {
            internal tk2dSpriteAnimationFrame frame;
            internal tk2dSpriteCollectionData original;
            internal int id,number;
        }
        readonly Dictionary<string,Dictionary<string,Entry>> clips=new Dictionary<string,Dictionary<string,Entry>>(StringComparer.OrdinalIgnoreCase);
        readonly Dictionary<string,Entry> doors=new Dictionary<string,Entry>(StringComparer.OrdinalIgnoreCase);
        readonly List<Mapping> assigned=new List<Mapping>(4400);
        readonly string path;
        readonly Action<string> report,warn;
        readonly Func<bool> enabled;
        readonly Harmony patches;
        static ScenePages owner;
        Texture2D[] pages;
        Material[] materials;
        tk2dSpriteCollectionData sheet;
        GameObject obj;
        bool fault;
        bool applying;
        int count;
        public int Count {get{return assigned.Count;}}
        public ScenePages(string path,Func<bool> enabled,Action<string> report,Action<string> warn){
            this.path=path;this.enabled=enabled;this.report=report;this.warn=warn;
            patches=new Harmony("local.lappland.motionlive.pages");
            Type api=Type.GetType("Stitchwork.Handlers.AppliqueLoader, Stitchwork",true);
            var flags=BindingFlags.Static|BindingFlags.NonPublic|BindingFlags.Public;
            MethodInfo reset=api.GetMethod("RestoreAll",flags,null,Type.EmptyTypes,null);
            MethodInfo commit=api.GetMethod("Apply",flags,null,Type.EmptyTypes,null);
            if(reset==null||commit==null)throw new MissingMethodException("Stitchwork clip interface");
            try{
                patches.Patch(reset,prefix:new HarmonyMethod(typeof(ScenePages),"BeforeRestore"));
                patches.Patch(commit,postfix:new HarmonyMethod(typeof(ScenePages),"AfterApply"));
                owner=this;
            }catch{patches.UnpatchSelf();throw;}
        }
        static void BeforeRestore(){if(owner!=null)owner.Restore();}
        static void AfterApply(){if(owner!=null)owner.Apply();}
        static string Text(BinaryReader reader){
            int n=reader.ReadUInt16();
            if(n<1||n>500)throw new InvalidDataException("Sprite address");
            return System.Text.Encoding.UTF8.GetString(reader.ReadBytes(n));
        }
        static Material FindTemplate(tk2dSpriteAnimation[] libs,string family,string collection){
            foreach(var library in libs){
                if(!library||library.name!=family||library.clips==null)continue;
                foreach(var c in library.clips){
                    if(c==null||c.frames==null)continue;
                    foreach(var f in c.frames){
                        if(f==null||!f.spriteCollection||f.spriteCollection.name!=collection)continue;
                        var data=f.spriteCollection.spriteDefinitions;
                        if(data==null||f.spriteId<0||f.spriteId>=data.Length||data[f.spriteId]==null)continue;
                        var mat=data[f.spriteId].material;
                        if(mat&&mat.shader&&mat.shader.name=="Sprites/Default-ColorFlash")return mat;
                    }
                }
            }
            return null;
        }
        void Load(Material template,Material hud){
            var timer=System.Diagnostics.Stopwatch.StartNew();
            using(var r=new BinaryReader(File.OpenRead(path))){
                if(r.ReadInt32()!=0x3650414c)throw new InvalidDataException("Atlas header");
                int n=r.ReadUInt16();count=r.ReadUInt16();
                if(n<1||n>32||count<1||count>6000)throw new InvalidDataException("Page count");
                pages=new Texture2D[n];materials=new Material[n*2];
                for(int i=0;i<count;i++){
                    var entry=new Entry{number=i,collection=Text(r)};
                    string clip=Text(r);
                    entry.sprite=Text(r);entry.name=entry.sprite+"#"+clip;
                    entry.page=r.ReadUInt16();entry.x=r.ReadUInt16();entry.y=r.ReadUInt16();
                    entry.w=r.ReadUInt16();entry.h=r.ReadUInt16();
                    entry.px=r.ReadInt32();entry.py=r.ReadInt32();
                    if(entry.page>=n||entry.w<2||entry.h<2||entry.x+entry.w>2048||entry.y+entry.h>2048||
                       entry.px< -4096||entry.px>4096||entry.py< -4096||entry.py>4096)throw new InvalidDataException("Page geometry");
                    Dictionary<string,Entry> slot;
                    if(!clips.TryGetValue(clip,out slot))clips.Add(clip,slot=new Dictionary<string,Entry>(StringComparer.OrdinalIgnoreCase));
                    string address=entry.collection+"\t"+entry.sprite;
                    slot.Add(address,entry);
                    // A doorway can briefly lose both its animator and its
                    // applied collection. Only index the known player doors.
                    if((entry.collection=="Knight"||entry.collection=="Hornet Cloakless Cln")&&
                       (clip=="Enter"||clip=="Exit"||clip=="Exit Door To Idle"||clip=="Exit To Idle")){
                        if(!doors.ContainsKey(address)||clip=="Enter"||clip=="Exit")doors[address]=entry;
                    }
                }
                for(int i=0;i<n;i++){
                    int bytes=r.ReadInt32();
                    if(bytes<20||bytes>20000000)throw new InvalidDataException("Page length");
                    Texture2D page=pages[i]=new Texture2D(2,2,TextureFormat.RGBA32,false);
                    page.name="Lappland page "+i;
                    page.hideFlags=HideFlags.HideAndDontSave;
                    if(!ImageConversion.LoadImage(page,r.ReadBytes(bytes),true)||page.width!=2048||page.height>2048)throw new InvalidDataException("Page decode");
                    page.filterMode=FilterMode.Bilinear;page.wrapMode=TextureWrapMode.Clamp;
                }
                if(r.BaseStream.Position!=r.BaseStream.Length)throw new InvalidDataException("Unexpected atlas trailer");
            }
            obj=new GameObject("Lappland shared scene pages");obj.hideFlags=HideFlags.HideAndDontSave;
            UnityEngine.Object.DontDestroyOnLoad(obj);
            sheet=obj.AddComponent<tk2dSpriteCollectionData>();
            sheet.spriteCollectionName="Lappland_Pages";
            sheet.premultipliedAlpha=false;
            sheet.needMaterialInstance=false;sheet.materialIdsValid=true;
            for(int i=0;i<materials.Length;i++){
                var mat=materials[i]=new Material(i<pages.Length?template:hud);
                mat.name="Lappland page material "+i;mat.hideFlags=HideFlags.HideAndDontSave;mat.mainTexture=pages[i%pages.Length];
            }
            sheet.materials=sheet.materialInsts=materials;
            sheet.textures=pages;
            sheet.material=materials[0];
            var defs=new tk2dSpriteDefinition[count];
            foreach(var map in clips.Values)foreach(Entry e in map.Values){
                float w=pages[e.page].width,h=pages[e.page].height;
                if(e.y+e.h>h)throw new InvalidDataException("Atlas bounds");
                float x0=-e.px/64f,y0=-e.py/64f,x1=x0+e.w/64f,y1=y0+e.h/64f;
                float u0=(e.x+.5f)/w,u1=(e.x+e.w-.5f)/w,v0=1f-(e.y+e.h-.5f)/h,v1=1f-(e.y+.5f)/h;
                var d=new tk2dSpriteDefinition();
                int materialId=e.page+(e.collection=="HUD Cln"?pages.Length:0);
                d.name=e.name;d.material=d.materialInst=materials[materialId];d.materialId=materialId;
                d.positions=new[]{new Vector3(x0,y0),new Vector3(x1,y0),new Vector3(x0,y1),new Vector3(x1,y1)};
                d.uvs=new[]{new Vector2(u0,v0),new Vector2(u1,v0),new Vector2(u0,v1),new Vector2(u1,v1)};
                d.indices=new[]{0,3,1,2,3,0};
                d.normals=new[]{Vector3.back,Vector3.back,Vector3.back,Vector3.back};
                d.tangents=new Vector4[0];
                d.texelSize=new Vector2(1f/64f,1f/64f);
                d.untrimmedBoundsData=d.boundsData=new[]{new Vector3((x0+x1)*.5f,(y0+y1)*.5f),new Vector3((x1-x0)*.5f,(y1-y0)*.5f,.1f)};
                defs[e.number]=d;
            }
            sheet.spriteDefinitions=defs;
            report("Shared page load "+pages.Length+" / "+count+" sprites in "+timer.ElapsedMilliseconds+" ms");
        }
        // Resolve the exact player address during a scene reload without
        // writing back to the source collection or any animation fields.
        internal bool Resolve(tk2dSpriteCollectionData data,tk2dSpriteDefinition visible,string clip,out tk2dSpriteDefinition found){
            found=null;
            if(!sheet||data==sheet||!data||fault)return false;
            string address=data.name+"\t"+visible.name;
            Dictionary<string,Entry> set;
            Entry entry;
            if(String.IsNullOrEmpty(clip)||!clips.TryGetValue(clip,out set)||!set.TryGetValue(address,out entry)){
                if(!doors.TryGetValue(address,out entry))return false;
            }
            found=sheet.spriteDefinitions[entry.number];
            return found!=null;
        }
        internal void Restore(){
            for(int i=assigned.Count-1;i>=0;i--){
                var a=assigned[i];
                if(a.frame.spriteCollection==sheet&&a.frame.spriteId==a.number&&a.original){
                    a.frame.spriteCollection=a.original;a.frame.spriteId=a.id;
                }
            }
            assigned.Clear();
        }
        internal void Apply(){
            if(fault||applying)return;
            applying=true;
            try{
                Restore();
                if(!enabled())return;
                var timer=System.Diagnostics.Stopwatch.StartNew();
                var libs=Resources.FindObjectsOfTypeAll<tk2dSpriteAnimation>();
                // Stitchwork can apply once during Pre_Menu_Loader. There
                // is no character material then. Wait for the actual library.
                if(!sheet){
                    var mat=FindTemplate(libs,"Knight","Knight");
                    var hud=FindTemplate(libs,"HUD Anim","HUD Cln");
                    if(!mat||!hud)return;
                    Load(mat,hud);
                    timer.Restart();
                }
                foreach(var lib in libs)if(lib&&lib.clips!=null)foreach(var c in lib.clips){
                    Dictionary<string,Entry> set;
                    if(c==null||c.frames==null||String.IsNullOrEmpty(c.name)||!clips.TryGetValue(c.name,out set))continue;
                    foreach(var frame in c.frames){
                        if(frame==null)continue;
                        var src=frame.spriteCollection;
                        if(!src||src==sheet||src.spriteDefinitions==null||frame.spriteId<0||frame.spriteId>=src.spriteDefinitions.Length)continue;
                        var d=src.spriteDefinitions[frame.spriteId];
                        if(d==null||String.IsNullOrEmpty(d.name))continue;
                        Entry e;
                        if(!set.TryGetValue(src.name+"\t"+d.name,out e))continue;
                        assigned.Add(new Mapping{frame=frame,original=src,id=frame.spriteId,number=e.number});
                        frame.spriteCollection=sheet;frame.spriteId=e.number;
                    }
                }
                report("Shared page bindings "+assigned.Count+" in "+timer.ElapsedMilliseconds+" ms");
            }catch(Exception err){
                Restore();fault=true;warn("Shared pages inactive: "+err);
            }finally{applying=false;}
        }
        public void Dispose(){
            if(owner==this)owner=null;
            Restore();patches.UnpatchSelf();
            if(obj)UnityEngine.Object.Destroy(obj);
            if(materials!=null)foreach(var mat in materials)if(mat)UnityEngine.Object.Destroy(mat);
            if(pages!=null)foreach(var tex in pages)if(tex)UnityEngine.Object.Destroy(tex);
        }
    }
}
