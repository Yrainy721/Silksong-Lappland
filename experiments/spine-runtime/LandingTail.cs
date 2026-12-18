// Feet, input and the tk2d clock never wait for the tail. Retain the
// displayed three-joint chain across touchdown, including an early exit
// into idle, and evaluate the original flight keys without filtering.
using UnityEngine;
namespace Lappland.Live {
    internal sealed class LandingTail {
        struct Spring {
            float value,speed;
            public void Seed(float target){value=target;speed=0f;}
            // Analytic critical damping, with angular targets unwrapped at
            // the previous sample so +/-180 cannot cause a full rotation.
            public float To(float target,float rate,float dt){
                float x=value-target,b=speed+rate*x,k=Mathf.Exp(-rate*dt);
                speed=(speed-rate*b*dt)*k;
                return value=target+(x+b*dt)*k;
            }
            public float Turn(float target,float rate,float dt){
                return To(value+Mathf.DeltaAngle(value,target),rate,dt);
            }
        }
        Spring x,y,baseAngle,midAngle,tipAngle;
        Transform2 root,middle,tip;
        int previous=-1;
        bool ready,responding;
        float phase,release;
        public void Reset(){ready=responding=false;previous=-1;phase=release=0f;}
        static bool Touchdown(string n){
            switch(n){
                case "Land":case "Land Q":case "HardLand":case "HardLand Quick":
                case "Hop Land":case "Super Hard Land":case "HardLand Greymoor":
                case "Land To Run":case "Land To Walk":case "Land to Sprint":
                case "Mantle Land":case "Mantle Land To Idle":case "Mantle Land To Run":case "Dash Down Land":
                case "Bonked Land":case "Downspike Recovery Land":return true;
                default:return false;
            }
        }
        static bool Rest(string n){
            return n=="Idle"||n=="Idle Windy"||n=="Idle Rest"||ArmedRest.Matches(n);
        }
        static float Angle(Transform2 b){return Mathf.Atan2(b.s,b.c)*Mathf.Rad2Deg;}
        static void Aim(ref Transform2 b,float a){
            float r=a*Mathf.Deg2Rad;
            b.c=Mathf.Cos(r);b.s=Mathf.Sin(r);
        }
        // Rebuild each child's attachment from the old local offset.
        // This keeps both links at the length authored for this sample.
        static void Join(ref Transform2 child,Transform2 parent,Transform2 original,Transform2 originalChild){
            float dx=originalChild.x-original.x,dy=originalChild.y-original.y;
            float u=dx*original.c+dy*original.s,v=dy*original.c-dx*original.s;
            child.x=parent.x+u*parent.c-v*parent.s;
            child.y=parent.y+u*parent.s+v*parent.c;
        }
        public void Apply(Transform2[] pose,string name,float dt,int stamp,bool air,bool travel){
            if(stamp==previous){
                if(responding){pose[40]=root;pose[57]=middle;pose[58]=tip;}
                return;
            }
            previous=stamp;
            var a=pose[40];var b=pose[57];var c=pose[58];
            bool rest=Rest(name),land=Touchdown(name);
            bool exit=travel&&responding&&release>0f;
            if(air||!(land||rest||exit)){
                responding=false;ready=air||travel;release=phase=0f;
                if(ready){
                    x.Seed(a.x);y.Seed(a.y);
                    baseAngle.Seed(Angle(a));midAngle.Seed(Angle(b));tipAngle.Seed(Angle(c));
                }
                return;
            }
            float u=Angle(a),v=Angle(b),w=Angle(c);
            if(rest){
                // The six-key idle breath loops twice per second. Give the
                // tail its own small slow swing, with the tip following last.
                phase=Mathf.Repeat(phase+dt*2.65f,2f*Mathf.PI);
                u=130f+1.4f*Mathf.Sin(phase);
                v=135f+3.4f*Mathf.Sin(phase-.32f);
                w=137f+5f*Mathf.Sin(phase-.65f);
            }else phase=0f;
            if(!ready){
                x.Seed(a.x);y.Seed(a.y);
                baseAngle.Seed(u);midAngle.Seed(v);tipAngle.Seed(w);
            }
            ready=responding=true;
            if(land||rest)release=.18f;
            else release=Mathf.Max(0f,release-dt);
            float mix=Mathf.SmoothStep(0f,1f,release/.18f);
            root=a;middle=b;tip=c;
            root.x=Mathf.Lerp(a.x,x.To(a.x,37f,dt),mix);
            root.y=Mathf.Lerp(a.y,y.To(a.y,37f,dt),mix);
            Aim(ref root,Mathf.LerpAngle(Angle(a),baseAngle.Turn(u,25f,dt),mix));
            Aim(ref middle,Mathf.LerpAngle(Angle(b),midAngle.Turn(v,21f,dt),mix));
            Aim(ref tip,Mathf.LerpAngle(Angle(c),tipAngle.Turn(w,18f,dt),mix));
            Join(ref middle,root,a,b);Join(ref tip,middle,b,c);
            pose[40]=root;pose[57]=middle;pose[58]=tip;
        }
    }
}
