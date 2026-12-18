// Re-use the existing glove, sleeve and sword art. Some air keys split a
// foreshortened blade at the guard. Resample the forward grip by atlas UV
// once on load so the sword no longer collapses and reappears backwards.
using System;
using System.Collections.Generic;
using UnityEngine;
namespace Lappland.Live {
    // The tip vertex survives even when a turn splits the original polygon.
    // Locate it once per sampled mesh, then use the final, projected position.
    internal struct BladeEnd {
        public int vertex,bind;
        public float Reach(Bind[] weights,float t){
            if(vertex<=0)return 132f;
            Bind point=weights[bind];
            return point.x+point.dx*t;
        }
    }
    internal sealed class GuardGeometry {
        readonly Segment source;
        readonly int[] offset;
        readonly Transform2[] rest;
        readonly Vector2 farTip,nearTip;
        Vector2 TipAddress(int bone){
            int best=-1;
            for(int i=0;i<offset.Length;i++){
                Bind v=source.binds[offset[i]];
                if(v.bone==bone&&(best<0||v.x>source.binds[offset[best]].x))best=i;
            }
            if(best<0)throw new System.IO.InvalidDataException("Missing sword reference");
            return source.uv[best];
        }
        public void Locate(Segment seg){
            if(seg.located)return;
            seg.located=true;
            int k=0;
            for(int i=0;i<seg.count.Length;i++)for(int j=0;j<seg.count[i];j++,k++){
                int bone=seg.binds[k].bone;
                if(bone!=23&&bone!=25)continue;
                if((seg.uv[i]-(bone==23?farTip:nearTip)).sqrMagnitude>=1e-12f)continue;
                var end=new BladeEnd{vertex=i+1,bind=k};
                if(bone==23)seg.far=end;else seg.near=end;
            }
        }
        static bool Grip(int id){return id==22||id==23||id==25||id==38;}
        public GuardGeometry(Segment template,int[] parents){
            source=template;
            offset=new int[source.count.Length];
            rest=new Transform2[parents.Length];
            for(int j=0;j<rest.Length;j++)source.Resolve(j,0f,parents,rest);
            for(int j=1;j<offset.Length;j++)offset[j]=offset[j-1]+source.count[j-1];
            farTip=TipAddress(23);nearTip=TipAddress(25);
        }
        Vector2 Vertex(int index){
            Bind b=source.binds[offset[index]];
            return new Vector2(b.x,b.y);
        }
        static float Cross(Vector2 a,Vector2 b){return a.x*b.y-a.y*b.x;}
        bool BindPoint(int bone,Vector2 uv,ref Bind result){
            var triangles=source.indices;
            for(int i=0;i<triangles.Length;i+=3){
                int a=triangles[i],b=triangles[i+1],c=triangles[i+2];
                if(source.binds[offset[a]].bone!=bone||source.binds[offset[b]].bone!=bone||
                   source.binds[offset[c]].bone!=bone)continue;
                Vector2 o=source.uv[a],u=source.uv[b]-o,v=source.uv[c]-o,r=uv-o;
                float d=Cross(u,v);
                if(Mathf.Abs(d)<1e-11f)continue;
                float x=Cross(r,v)/d,y=Cross(u,r)/d;
                if(x<-.001f||y<-.001f||x+y>1.001f)continue;
                Vector2 pos=Vertex(a)*(1f-x-y)+Vertex(b)*x+Vertex(c)*y;
                result.x=pos.x;result.y=pos.y;result.dx=result.dy=0f;
                return true;
            }
            return false;
        }
        // Only the player clawline. NeedleThrow and the crest attack tracks
        // are independent, even when part of a sprite name is shared.
        public static bool IsHarpoon(string name){
            return name=="Harpoon Antic"||name=="Harpoon Throw"||name=="Harpoon Dash"||
                name=="Harpoon Catch"||name=="Harpoon Catch Back";
        }
        public void Prepare(Dictionary<string,Slot[]> lib){
            foreach(var pair in lib){
                string name=pair.Key;
                if(name!="Airborne"&&name!="Hop"&&name!="Fall"&&name!="Double Jump"&&!IsHarpoon(name))continue;
                var track=pair.Value;
                foreach(var cell in track)foreach(var seg in cell.variants){
                    if(seg==null)continue;
                    var alt=(Bind[])seg.binds.Clone();
                    int k=0,bits=0;
                    for(int i=0;i<seg.count.Length;i++)for(int j=0;j<seg.count[i];j++,k++){
                        int bone=alt[k].bone;
                        if(!Grip(bone))continue;
                        if(seg.count[i]!=1||!BindPoint(bone,seg.uv[i],ref alt[k]))
                            throw new System.IO.InvalidDataException("Flight grip "+name+" "+cell.index+"/"+bone);
                        bits|=bone==22?1:bone==23?2:bone==25?4:8;
                    }
                    if(bits==15)seg.guard=alt;
                }
            }
        }
        // Place the hilt using the exact wrist-local socket of the reference
        // key. Its guard and fingers keep the same orientation to each other.
        public void Aim(Transform2[] pose,int hand,int sword,float degrees){
            var h=rest[hand];var b=rest[sword];var now=pose[hand];
            float a=degrees*Mathf.Deg2Rad;
            float u=Mathf.Cos(a),v=Mathf.Sin(a);
            float c=u*b.c+v*b.s,s=v*b.c-u*b.s;
            float x=b.x-h.x,y=b.y-h.y;
            now.c=h.c*c-h.s*s;now.s=h.s*c+h.c*s;
            pose[hand]=now;
            pose[sword]=new Transform2{x=now.x+c*x-s*y,y=now.y+s*x+c*y,c=u,s=v};
        }
    }
}
