// Minimal, project-specific Spine pose player. No UnityEditor or game assets.
// Local rotation + position, a parent hierarchy, weighted attachment influences
// and per-key deformation. The existing exporter solves animation constraints.
using System;
using System.IO;
using System.Text;
using System.Collections.Generic;
using UnityEngine;

namespace Lappland.Live {
    // Mono RigReader reads every value through a stream. A small sliding
    // window avoids both that overhead and a second copy of the whole bank.
    internal sealed class RigReader : IDisposable {
        readonly FileStream stream;
        readonly byte[] page=new byte[256*1024];
        int pos,end;
        public RigReader(string path){
            if(!BitConverter.IsLittleEndian)throw new NotSupportedException("little endian rig");
            stream=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read,65536,FileOptions.SequentialScan);
        }
        void Refill(int n){
            int left=end-pos;
            if(left>0)Buffer.BlockCopy(page,pos,page,0,left);
            pos=0;end=left;
            do{
                int read=stream.Read(page,end,page.Length-end);
                if(read<=0)throw new EndOfStreamException("Unexpected end of motion data");
                end+=read;
            }while(end<n);
        }
        public byte ReadByte(){if(pos==end)Refill(1);return page[pos++];}
        public ushort ReadUInt16(){
            if(end-pos<2)Refill(2);int k=pos;pos+=2;
            return (ushort)(page[k]|(page[k+1]<<8));
        }
        public int ReadInt32(){if(end-pos<4)Refill(4);pos+=4;return BitConverter.ToInt32(page,pos-4);}
        public uint ReadUInt32(){return unchecked((uint)ReadInt32());}
        public float ReadSingle(){if(end-pos<4)Refill(4);pos+=4;return BitConverter.ToSingle(page,pos-4);}
        public byte[] ReadBytes(int count){
            var result=new byte[count];int k=0;
            while(k<count){
                if(end==pos)Refill(1);
                int n=Math.Min(count-k,end-pos);
                Buffer.BlockCopy(page,pos,result,k,n);pos+=n;k+=n;
            }
            return result;
        }
        public bool Complete {get{return pos==end&&stream.Position==stream.Length;}}
        public void Dispose(){stream.Dispose();}
    }
    internal struct Transform2 {
        public float x,y,c,s;
    }
    internal struct Key {
        public float x,y,a,dx,dy,da;
    }
    internal struct Bind {
        public int bone;
        public float weight,x,y,dx,dy;
    }
    internal sealed class Segment {
        public Key[] keys;
        public Blade blade;
        public ReaperSword reaper;
        public SpinCore spin;
        public float orientation;
        public Vector2[] uv;
        public Color32[] ink;
        public int[] indices, flipped;
        public byte[] count;
        public Bind[] binds,guard;
        public bool located;
        public BladeEnd far,near;

        public Segment(RigReader r,int joints) {
            keys=new Key[joints];
            for(int i=0;i<joints;i++){
                keys[i]=new Key{x=r.ReadSingle(),y=r.ReadSingle(),a=r.ReadSingle(),
                    dx=r.ReadSingle(),dy=r.ReadSingle(),da=r.ReadSingle()};
            }
            orientation=r.ReadByte()==0 ? 1f : -1f;
            int n=r.ReadUInt16(),influences=r.ReadUInt16(),tri=r.ReadUInt16();
            if(n==0||n>2048||influences<n||influences>n*4||tri%3!=0||tri>12000)
                throw new InvalidDataException("Mesh size");
            uv=new Vector2[n];ink=new Color32[n];count=new byte[n];
            indices=new int[tri];flipped=new int[tri];binds=new Bind[influences];
            for(int i=0;i<tri;i++){
                int v=r.ReadUInt16();
                if(v>=n)throw new InvalidDataException("Triangle index");
                indices[i]=v;
                flipped[i%3==0?i:(i%3==1?i+1:i-1)]=v;
            }
            int slot=0;
            for(int i=0;i<n;i++){
                uv[i]=new Vector2(r.ReadSingle(),r.ReadSingle());
                ink[i]=new Color32(r.ReadByte(),r.ReadByte(),r.ReadByte(),r.ReadByte());
                count[i]=r.ReadByte();
                if(count[i]<1||count[i]>4)throw new InvalidDataException("Weights");
                float sum=0;
                for(int j=0;j<count[i];j++){
                    int b=r.ReadByte();
                    if(b>=joints)throw new InvalidDataException("Bone index");
                    float w=r.ReadSingle();sum+=w;
                    if(slot>=influences)throw new InvalidDataException("Weight count");
                    binds[slot++]=new Bind{bone=b,weight=w,x=r.ReadSingle(),y=r.ReadSingle(),
                        dx=r.ReadSingle(),dy=r.ReadSingle()};
                }
                if(!(Math.Abs(sum-1f)<.001f))throw new InvalidDataException("Weight sum");
            }
            if(slot!=influences)throw new InvalidDataException("Missing weight");
        }

        internal void Resolve(int i,float t,int[] parents,Transform2[] pose){
            Key k=keys[i];
            float a=k.a+t*k.da,ca=Mathf.Cos(a),sa=Mathf.Sin(a);
            float x=k.x+t*k.dx,y=k.y+t*k.dy;
            if(i==0)pose[i]=new Transform2{x=x,y=y,c=ca,s=sa};
            else {
                Transform2 p=pose[parents[i]];
                pose[i]=new Transform2{
                    x=p.x+p.c*x-p.s*y,y=p.y+p.s*x+p.c*y,
                    c=p.c*ca-p.s*sa,s=p.s*ca+p.c*sa};
            }
        }
        public void Skin(float t,int[] parents,Transform2[] pose,Vector3[] mesh,float sx,float sy,MotionDynamics motion) {
            for(int i=0;i<pose.Length;i++)Resolve(i,t,parents,pose);
            if(motion!=null)motion.Apply(pose);
            var weights=motion!=null&&motion.Arms(this,t)?guard:binds;
            var transfer=motion!=null&&motion.ground.Active?motion.ground:null;
            float scaleX=-orientation*sx/64f, scaleY=-sy/64f;
            int pos=0;
            for(int i=0;i<count.Length;i++){
                float px=0f,py=0f;
                int end=pos+count[i];
                for(;pos<end;pos++){
                    Bind v=weights[pos];
                    Transform2 b=pose[v.bone];
                    float x=v.x+t*v.dx,y=v.y+t*v.dy;
                    if(transfer!=null&&(v.bone==22||v.bone==23||v.bone==25))transfer.Grip(v.bone,ref x,ref y);
                    if(motion!=null){
                        if(v.bone==22)motion.TurnFingers(ref x,ref y);
                        if(v.bone==23||v.bone==25)motion.ProjectBlade(v.bone,ref x);
                    }
                    px+=v.weight*(b.x+b.c*x-b.s*y);
                    py+=v.weight*(b.y+b.s*x+b.c*y);
                }
                mesh[i]=new Vector3(px*scaleX,py*scaleY,0f);
            }
            if(transfer!=null)motion.FinishGrip();
        }
    }
    internal sealed class Slot {
        public string name,native;
        public bool Matches(string actual){
            return String.Equals(actual,name,StringComparison.OrdinalIgnoreCase)||String.Equals(actual,native,StringComparison.OrdinalIgnoreCase);
        }
        public Strike route;
        public int index;
        public ReaperGuide guide;
        public Vector2 scale,position,needleOverride;
        public int anonymous=-1;
        public float chargeA,chargeB;
        public bool longNeedle;
        public Segment[] variants=new Segment[5]; // ordinary, three sprint exits or channel phases, air
    }
    internal sealed class SkeletonBank {
        public readonly Dictionary<string,Slot[]> clips=new Dictionary<string,Slot[]>(StringComparer.Ordinal);
        public readonly Dictionary<string,Slot[]> cloakless=new Dictionary<string,Slot[]>(StringComparer.Ordinal);
        public readonly Dictionary<string,Slot[]> hunter=new Dictionary<string,Slot[]>(StringComparer.Ordinal);
        public readonly Dictionary<string,Slot[]> wanderer=new Dictionary<string,Slot[]>(StringComparer.Ordinal);
        readonly Dictionary<string,Slot[]> beast=new Dictionary<string,Slot[]>(StringComparer.Ordinal);
        readonly Dictionary<string,Slot[]> shaman=new Dictionary<string,Slot[]>(StringComparer.Ordinal);
        readonly Dictionary<string,Slot[]> rage=new Dictionary<string,Slot[]>(StringComparer.Ordinal);
        readonly Dictionary<string,Slot[]> reaper=new Dictionary<string,Slot[]>(StringComparer.Ordinal);
        public int ReaperCount {get{return reaper.Count;}}
        readonly Dictionary<string,Slot[]>[] weapons=NewWeapons();
        static Dictionary<string,Slot[]>[] NewWeapons(){
            var result=new Dictionary<string,Slot[]>[6];
            for(int i=0;i<result.Length;i++)result[i]=new Dictionary<string,Slot[]>(StringComparer.Ordinal);
            return result;
        }
        public int WeaponCount {
            get {int n=0;foreach(var library in weapons)n+=library.Count;return n;}
        }
        Dictionary<string,Slot[]> Library(int crest){
            if(crest>=6&&crest<6+weapons.Length)return weapons[crest-6];
            switch(crest){
                case 0:return clips;
                case 1:return hunter;
                case 2:return wanderer;
                case 3:return beast;
                case 4:return shaman;
                case 5:return rage;
                case 12:return reaper;
                default:throw new InvalidDataException("Crest");
            }
        }
        public bool Find(int crest,string name,out Slot[] track){
            // Rage replaces only part of the Warrior group. Spin clips
            // already have distinct names in the shared Warrior library.
            if(Library(crest).TryGetValue(name,out track))return true;
            return crest==5&&beast.TryGetValue(name,out track);
        }
        public int ExtraCount {get{return beast.Count+shaman.Count+rage.Count;}}
        public int[] parents;
        public MotionDynamics motion;
        public Transform2[] bones;
        public Vector3[] positions,normals;
        public Color32[] colors;
        public Texture2D atlas;
        public int frameCount;
        internal static string Text(RigReader r) {
            return Encoding.UTF8.GetString(r.ReadBytes(r.ReadUInt16()));
        }
        public void Read(string path){
            byte[] png;
            int capacity=0;
            using(var r=new RigReader(path)){
                if(r.ReadUInt32()!=0x3653524c)throw new InvalidDataException("File format");
                int length=r.ReadInt32();
                if(length<8||length>16000000)throw new InvalidDataException("Texture");
                png=r.ReadBytes(length);
                int n=r.ReadUInt16();
                if(n!=73)throw new InvalidDataException("Default skeleton");
                parents=new int[n];bones=new Transform2[n];string[] names=new string[n];
                for(int i=0;i<n;i++){
                    parents[i]=r.ReadUInt16()-1;
                    if(parents[i]>=i||parents[i]<-1||(i>0&&parents[i]<0))throw new InvalidDataException("Hierarchy");
                    names[i]=Text(r);
                }
                motion=new MotionDynamics(parents,names);
                int num=r.ReadUInt16();
                for(int j=0;j<num;j++){
                    byte crest=r.ReadByte();
                    if(crest>12)throw new InvalidDataException("Crest");
                    Strike route=Strike.None;
                    var scale=Vector2.one;
                    var position=Vector2.zero;
                    float chargeA=0f,chargeB=0f;
                    bool longNeedle=false;
                    if(crest!=0){
                        route=(Strike)r.ReadByte();
                        if((crest<3&&route==Strike.None)||route>Strike.DashUpper)throw new InvalidDataException("Attack ID");
                        scale=new Vector2(r.ReadSingle(),r.ReadSingle());
                        position=new Vector2(r.ReadSingle(),r.ReadSingle());
                        chargeA=r.ReadSingle();chargeB=r.ReadSingle();longNeedle=r.ReadByte()!=0;
                    }
                    Vector2 factors=crest>=6?new Vector2(r.ReadSingle(),r.ReadSingle()):Vector2.zero;
                    string name=Text(r);
                    Slot[] track=new Slot[r.ReadUInt16()];
                    var guide=crest==12&&route!=Strike.None?new ReaperGuide(r):null;
                    const string prefix="Cloakless/";
                    if(crest==0&&name.StartsWith(prefix,StringComparison.Ordinal))cloakless.Add(name.Substring(prefix.Length),track);
                    else Library(crest).Add(name,track);
                    frameCount+=track.Length;
                    for(int f=0;f<track.Length;f++){
                        Slot cell=new Slot{name=Text(r),index=f,guide=guide,route=route,scale=scale,position=position,
                            chargeA=chargeA,chargeB=chargeB,longNeedle=longNeedle,needleOverride=factors};
                        if(cell.name.StartsWith("@",StringComparison.Ordinal)){
                            if(crest!=7||name!="Revenge Slash"||track.Length!=7||
                                !int.TryParse(cell.name.Substring(1),out cell.anonymous)||cell.anonymous<0)
                                throw new InvalidDataException("Unexpected anonymous frame");
                        }
                        int sep=cell.name.LastIndexOf('#');
                        cell.native=sep>0?cell.name.Substring(0,sep):cell.name;
                        track[f]=cell;
                        int count=r.ReadByte();
                        for(int k=0;k<count;k++){
                            int id=r.ReadByte();
                            if(id>=cell.variants.Length||cell.variants[id]!=null)throw new InvalidDataException("Duplicate variant");
                            Segment seg=new Segment(r,n);
                            if(guide!=null)seg.reaper=new ReaperSword(r,seg.uv.Length);
                            else if(route==Strike.Spin||route==Strike.SpinRage)seg.spin=new SpinCore(r,seg.uv.Length);
                            else if(route!=Strike.None)seg.blade=new Blade(r,seg.uv.Length);
                            cell.variants[id]=seg;
                            capacity=Math.Max(capacity,seg.uv.Length);
                        }
                        if(cell.variants[0]==null)throw new InvalidDataException(name+" missing pose");
                    }
                }
                if(!r.Complete||capacity<1)throw new InvalidDataException("Rig length");
            }
            motion.guard=new GuardGeometry(clips["Land"][0].variants[0],parents);
            motion.guard.Prepare(clips);
            motion.guard.Prepare(cloakless);
            positions=new Vector3[capacity];normals=new Vector3[capacity];colors=new Color32[capacity];
            for(int i=0;i<capacity;i++)normals[i]=Vector3.back;
            atlas=new Texture2D(2,2,TextureFormat.RGBA32,false);
            atlas.name="Lappland 3.5.51 default rig";
            atlas.wrapMode=TextureWrapMode.Clamp;atlas.filterMode=FilterMode.Bilinear;
            atlas.hideFlags=HideFlags.HideAndDontSave;
            if(!ImageConversion.LoadImage(atlas,png,true))throw new InvalidDataException("Rig page");
        }
    }
}
