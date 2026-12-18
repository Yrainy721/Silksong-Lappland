using System;
using System.IO;
using System.Text;
using System.Collections.Generic;
using UnityEngine;

namespace Lappland.Live {
    // Only created for the sprite outfit, F8 or a failed rig. There is no
    // update loop. The live rig never opens the LPA5 file or touches a PNG.
    internal sealed class PackAir : IDisposable {
        const int Capacity=24;
        sealed class Cell {
            internal string name;
            internal int w,h,x,y,offset,size;
            internal Texture2D tex;
            internal LinkedListNode<Cell> node;
        }
        readonly string file;
        readonly Dictionary<string,Cell> normal=new Dictionary<string,Cell>(StringComparer.OrdinalIgnoreCase);
        readonly Dictionary<string,Cell[]> exits=new Dictionary<string,Cell[]>(StringComparer.OrdinalIgnoreCase);
        readonly LinkedList<Cell> cache=new LinkedList<Cell>();
        readonly MaterialPropertyBlock saved=new MaterialPropertyBlock(),work=new MaterialPropertyBlock();
        static readonly int main=Shader.PropertyToID("_MainTex"),flash=Shader.PropertyToID("_FlashAmount"),
            tint=Shader.PropertyToID("_FlashColor"),saturation=Shader.PropertyToID("_HeroDesaturation");
        string previous;
        int phase=-2;
        MeshRenderer painted;
        Texture2D overlay;
        internal int Count {get{return cache.Count;}}
        internal PackAir(string path){
            file=path;
            using(var input=File.OpenRead(file))
            using(var r=new BinaryReader(input)){
                if(input.Length>48*1024*1024||r.ReadUInt32()!=0x3541504c)throw new InvalidDataException("LPA5 header");
                int count=r.ReadInt32();
                if(count<1||count>500)throw new InvalidDataException("LPA5 size");
                for(int i=0;i<count;i++){
                    int len=r.ReadUInt16();
                    if(len==0||len>512)throw new InvalidDataException("LPA5 name");
                    var c=new Cell{name=Encoding.UTF8.GetString(r.ReadBytes(len)),
                        w=r.ReadUInt16(),h=r.ReadUInt16(),x=r.ReadUInt16(),y=r.ReadUInt16(),size=r.ReadInt32()};
                    c.offset=(int)input.Position;
                    if(c.w>768||c.h>768||c.x>=c.w||c.y>=c.h||c.size<32||c.size>1048576||
                       c.offset+c.size>input.Length)throw new InvalidDataException("LPA5 bounds");
                    input.Position+=c.size;
                    if(c.name[0]!='~'){normal.Add(c.name,c);continue;}
                    if(c.name.Length<4||c.name[2]!=':'||c.name[1]<'0'||c.name[1]>'2')throw new InvalidDataException("LPA5 exit");
                    string key=c.name.Substring(3);
                    Cell[] bank;
                    if(!exits.TryGetValue(key,out bank))exits.Add(key,bank=new Cell[3]);
                    int side=c.name[1]-'0';
                    if(bank[side]!=null)throw new InvalidDataException("Duplicate exit");
                    bank[side]=c;
                }
                if(input.Position!=input.Length)throw new InvalidDataException("LPA5 length");
            }
        }
        static int Big(byte[] p,int k){return p[k]<<24|p[k+1]<<16|p[k+2]<<8|p[k+3];}
        Texture2D Get(Cell c){
            if(c.node!=null)cache.Remove(c.node);
            if(!c.tex){
                byte[] bytes;
                using(var r=new BinaryReader(File.OpenRead(file))){
                    r.BaseStream.Position=c.offset;
                    bytes=r.ReadBytes(c.size);
                }
                if(bytes.Length!=c.size||Big(bytes,0)!=unchecked((int)0x89504e47)||Big(bytes,4)!=0x0d0a1a0a||
                   Big(bytes,12)!=0x49484452||Big(bytes,16)!=c.w||Big(bytes,20)!=c.h)
                    throw new InvalidDataException("LPA5 image");
                var tex=new Texture2D(2,2,TextureFormat.RGBA32,false);
                try{
                    if(!ImageConversion.LoadImage(tex,bytes,true)||tex.width!=c.w||tex.height!=c.h)
                        throw new InvalidDataException("LPA5 decode");
                    tex.hideFlags=HideFlags.HideAndDontSave;
                    tex.wrapMode=TextureWrapMode.Clamp;
                    tex.name="Lappland pack "+c.name;
                    c.tex=tex;
                }catch{UnityEngine.Object.Destroy(tex);throw;}
            }
            if(c.node==null)c.node=new LinkedListNode<Cell>(c);
            cache.AddFirst(c.node);
            if(cache.Count>Capacity){
                Cell victim=cache.Last.Value;
                cache.RemoveLast();
                victim.node=null;
                if(victim.tex)UnityEngine.Object.Destroy(victim.tex);
                victim.tex=null;
            }
            return c.tex;
        }
        void Restore(){
            if(painted&&overlay){
                painted.GetPropertyBlock(work);
                if(work.GetTexture(main)==overlay){
                    // Game flash and desaturation may have changed during a held cel.
                    if(work.HasFloat(flash))saved.SetFloat(flash,work.GetFloat(flash));
                    if(work.HasColor(tint))saved.SetColor(tint,work.GetColor(tint));
                    if(work.HasFloat(saturation))saved.SetFloat(saturation,work.GetFloat(saturation));
                    painted.SetPropertyBlock(saved.isEmpty?null:saved);
                }
            }
            painted=null;overlay=null;
        }
        internal void Reset(){
            previous=null;phase=-2;Restore();
        }
        public void Dispose(){
            Reset();
            foreach(var c in cache)if(c.tex)UnityEngine.Object.Destroy(c.tex);
            cache.Clear();
        }
        Cell Resolve(string name){
            const StringComparison mode=StringComparison.OrdinalIgnoreCase;
            Cell[] bank;
            if(!String.Equals(previous,name,mode)){
                previous=name;
                if(name.EndsWith("#Sprint Air",mode)||name.EndsWith("#Sprint Air Loop",mode)||
                   name.EndsWith("#Sprint Air Short",mode)||name.EndsWith("#Air Dash",mode)||
                   name.EndsWith("#Shuttlecock",mode))phase=-1;
                else if(phase>=-1&&phase<2&&exits.TryGetValue(name,out bank)&&bank[phase+1]!=null)phase++;
                else phase=-2;
            }
            if(phase>=0&&exits.TryGetValue(name,out bank))return bank[phase];
            Cell c;
            return normal.TryGetValue(name,out c)?c:null;
        }
        internal bool Draw(tk2dSprite src,MeshRenderer dst){
            if(painted&&painted!=dst)Reset();
            var def=src.CurrentSprite;
            if(def==null||String.IsNullOrEmpty(def.name)||def.positions==null||def.positions.Length!=4){Reset();return false;}
            Cell c=Resolve(def.name);
            if(c==null){Restore();return false;}
            var mat=dst.sharedMaterial;
            var original=mat&&mat.HasProperty(main)?mat.GetTexture(main):null;
            if(!original||original.width!=c.w||original.height!=c.h){Restore();return false;}
            float x=10000,y=10000;
            for(int i=0;i<4;i++){
                var v=def.positions[i];x=Mathf.Min(x,v.x);y=Mathf.Min(y,v.y);
            }
            if(Mathf.Abs(x*64+c.x)>.55f||Mathf.Abs(y*64+c.y)>.55f){Restore();return false;}
            if(painted==dst&&overlay&&overlay==c.tex){
                dst.GetPropertyBlock(work);
                if(work.GetTexture(main)==overlay)return true;
            }
            Restore();
            dst.GetPropertyBlock(saved);
            if(saved.GetTexture(main))return false;
            dst.GetPropertyBlock(work);
            var replacement=Get(c);
            replacement.filterMode=original.filterMode;
            work.SetTexture(main,replacement);
            dst.SetPropertyBlock(work);
            painted=dst;overlay=replacement;
            return true;
        }
    }
}
