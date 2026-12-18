// Grounded changes use the last displayed pose, including interrupted blends.
// World coordinates here are local to the actor, before its one facing flip.
// No simulation time, animation event, collider or transform is advanced.
using System;
using System.Collections.Generic;
using UnityEngine;

namespace Lappland.Live {
    internal sealed class GroundTransfer {
        const int Stand=1,Walk=2,Run=3,Stop=4,SlowStop=5,Pivot=6,WalkPivot=7,EndPivot=8;
        const int Left=23,Right=25;
        const int Count=14;
        readonly Transform2[] last,start;
        readonly Vector2[] lastGrip=new Vector2[Count*2],startGrip=new Vector2[Count*2];
        readonly float[] length={1f,1f},begin={1f,1f};
        int mode,request,left,right,finger;
        float fingerCos,fingerSin;
        bool hasPose,holdBack,guard,valid,mobileTurn,joined;
        float clock,duration,bodyTime,legTime,turnTime,shift;
        public bool Mixing {get{return hasPose&&clock<duration;}}
        public bool Pivoting {get{return request==Pivot||request==WalkPivot||request==EndPivot;}}
        public bool Active {get{return request!=0;}}
        public GroundTransfer(int n){start=new Transform2[n];last=new Transform2[n];}
        static float Smooth(float x){
            x=Mathf.Clamp01(x);return x*x*(3f-2f*x);
        }
        static int Which(string n){
            switch(n){
                case "Idle":case "Idle Windy":return Stand;
                case "Walk":case "Walk Q":case "Run To Walk":return Walk;
                case "Run":case "Run Q":case "Idle To Run":case "Idle To Run Short":return Run;
                case "Run To Idle":case "Run To Idle C":return Stop;
                case "Walk To Idle":return SlowStop;
                case "Turn":case "Turn Quick":return Pivot;
                case "TurnWalk":return WalkPivot;
                case "TurnToIdle":return EndPivot;
                default:return ArmedRest.Matches(n)?Stand:0;
            }
        }
        public void Reset(){
            mobileTurn=joined=false;mode=request=left=right=0;hasPose=valid=holdBack=guard=false;
            clock=duration=turnTime=0f;length[0]=length[1]=1f;
        }
        // Intro clips used to start with an already shortened sword at the
        // opposite angle. Keep the actual gait phase and do the transition
        // once on the rig. An idle stance gives a planted target for a stop.
        public Segment Choose(Dictionary<string,Slot[]> lib,string name,int i,int n,Segment raw,bool allow,ref float t){
            request=allow?Which(name):0;
            if(request==0)return raw;
            Slot[] alt;
            if(request==Run&&name!="Run"&&name!="Run Q"){
                if(lib.TryGetValue("Run",out alt)&&n<=alt.Length)return alt[alt.Length-n+i].variants[0];
            }else if(name=="Run To Walk"){
                if(lib.TryGetValue("Walk",out alt)&&n<=alt.Length)return alt[alt.Length-n+i].variants[0];
            }else if(request>=Stop){
                if(lib.TryGetValue("Idle",out alt)&&alt.Length>0){
                    t=0f;return alt[0].variants[0];
                }
            }else return raw;
            request=0;return raw;
        }
        public void Advance(bool changed,bool reversing,float dt,bool movingTurn,bool movingLoop){
            if(request==0){Reset();return;}
            bool pivot=Pivoting;
            bool newPath=hasPose&&(mode!=request||changed||mobileTurn!=movingTurn||(reversing&&movingTurn));
            mobileTurn=movingTurn;
            if(newPath){
                Array.Copy(last,start,last.Length);
                Array.Copy(lastGrip,startGrip,lastGrip.Length);
                begin[0]=length[0];begin[1]=length[1];
                // The moving turn already carries the running grip. Hold it
                // through a stationary brake following an interrupted run.
                joined=movingLoop&&mode==request&&(mode==Walk||mode==Run);
                holdBack=!mobileTurn&&request==Pivot&&(mode==Run||((mode==Stop||mode==Pivot)&&last[Left].c<-.18f));
                guard=valid;
                clock=turnTime=0f;
                bool running=mode==Run||request==Run||mode==Stop||request==Stop||holdBack||(mobileTurn&&request!=WalkPivot);
                duration=running?.221f:.164f;
                if(request==Run&&mode==Run)duration=.105f;
                bodyTime=Mathf.Min(duration,request==Run?.115f:.152f);
                legTime=Mathf.Min(duration,request==Run?.106f:request==Stop?.143f:.126f);
            }else if(hasPose)clock+=dt;
            if(reversing&&hasPose){
                turnTime=.119f;
                var h=last[6];
                shift=Mathf.Clamp(-2f*(h.x+32f*h.c),-32f,32f);
            }else turnTime=Mathf.Max(0,turnTime-dt);
            if(!pivot)holdBack=false;
            mode=request;
        }
        internal static void Mix(ref Transform2 now,Transform2 from,float amount){
            float dx=now.x-from.x,dy=now.y-from.y;
            now.x=from.x+amount*dx;now.y=from.y+amount*dy;
            // All body joints turn through acute arcs. Normalize the
            // interpolated direction so a blend never shrinks a limb.
            float x=from.c+(now.c-from.c)*amount,y=from.s+(now.s-from.s)*amount;
            float scale=x*x+y*y;
            if(scale>.00001f){
                float k=1f/Mathf.Sqrt(scale);now.c=x*k;now.s=y*k;
            }
        }
        // Blades roll out of the picture plane. Project the blade axis,
        // preserving a rigid grip and the full transverse width. This also
        // works when a second input interrupts a half-completed stop.
        void Weapon(Transform2[] pose,int bone,int side,float amount){
            var q=pose[bone];var a=start[bone];
            if(holdBack){
                q.c=side==0?-.99939f:-.97437f;q.s=side==0?-.03490f:.22495f;
            }
            length[side]=1f;
            if(amount<1f){
                float ratio=(1f-amount)*begin[side];
                float x=ratio*a.c+amount*q.c,y=ratio*a.s+amount*q.s;
                float size=Mathf.Sqrt(x*x+y*y);
                if(size>.0001f){q.c=x/size;q.s=y/size;}
                length[side]=Mathf.Clamp(size,.10f,1f);
            }
            // During the turn keep the tip above the floor. This only
            // affects the visual, never the sword of an active attack.
            if(q.s>.001f){
                float edge=side==0?-3.2f:-6.4f;
                length[side]=Mathf.Min(length[side],Mathf.Clamp((97f-q.y-q.c*edge)/(133f*q.s),.10f,1f));
            }
            pose[bone]=q;
        }
        float amountA,amountB;
        public void Solve(Transform2[] pose,bool accents){
            left=right=finger=0;
            amountA=amountB=1f;
            if(!Active)return;
            Transform2 hand=pose[22],blade=pose[Left];
            bool blend=Mixing;
            bool pivot=Pivoting;
            if(blend){
                float torso=Smooth(clock/bodyTime),legs=Smooth(clock/legTime);
                amountA=Smooth(clock/duration);
                amountB=Smooth(clock/(duration*.89f));
                for(int i=3;i<pose.Length;i++){
                    bool leg=i==15||i==16||i==20||i==31||i==32||i==36;
                    if(i==Left||i==Right){
                        // Project each axis once, after the hilt has followed the arm.
                        pose[i].x=Mathf.Lerp(start[i].x,pose[i].x,torso);
                        pose[i].y=Mathf.Lerp(start[i].y,pose[i].y,torso);
                    }else Mix(ref pose[i],start[i],leg?(joined?1f:legs):torso);
                }
            }
            if(accents&&(mode==Stop||mode==SlowStop||pivot)){
                float dip=(mode==Stop?3.3f:mode==SlowStop?1.4f:3.8f)*Mathf.Sin(Mathf.PI*Mathf.Clamp01(clock/.19f));
                for(int i=3;i<pose.Length;i++){
                    if(i==20||i==36)continue;
                    pose[i].y+=dip*((i==16||i==32)?.43f:1f);
                }
            }
            if(turnTime>0f){
                // Counter the actor's single flip at the neck. Keep each
                // blade, hand and arm in the same coordinate system.
                float dx=shift*Smooth(turnTime/.119f);
                for(int i=3;i<pose.Length;i++){
                    float k=i==20||i==36?0f:i==16||i==32?.25f:i==15||i==31||i==3||i==4?.57f:1f;
                    pose[i].x+=dx*k;
                }
            }
            Weapon(pose,Left,0,amountA);
            Weapon(pose,Right,1,amountB);
            // The far fingers are a separate attachment keyed in wrist
            // space. They have to follow the new blade axis around the palm.
            var h=pose[22];var b=pose[Left];
            float ac=hand.c*blade.c+hand.s*blade.s,as0=hand.c*blade.s-hand.s*blade.c;
            float bc=h.c*b.c+h.s*b.s,bs=h.c*b.s-h.s*b.c;
            fingerCos=bc*ac+bs*as0;fingerSin=bs*ac-bc*as0;
        }
        public void Save(Transform2[] pose){
            if(!Active)return;
            Array.Copy(pose,last,pose.Length);
            hasPose=true;
        }
        // Run and idle use the same fourteen material landmarks per
        // weapon, with different local positions around the handle.
        public void Grip(int bone,ref float x,ref float y){
            if(bone==22){
                // Ten sleeve vertices, then twelve on the gripping fingers.
                if(finger++>=10){
                    float dx=x-6.35f,dy=y+5f;
                    x=6.35f+dx*fingerCos-dy*fingerSin;
                    y=-5f+dx*fingerSin+dy*fingerCos;
                }
                return;
            }
            int side=bone==Left?0:1;
            int index=side==0?left++:right++;
            if(index>=Count)return;
            index+=side*Count;
            float w=side==0?amountA:amountB;
            if(guard&&w<1f){
                Vector2 v=startGrip[index];x=v.x+(x-v.x)*w;y=v.y+(y-v.y)*w;
            }
            lastGrip[index]=new Vector2(x,y);
            if(x>0f)x*=length[side];
        }
        // A new input can interrupt an attack recovery while the blade is
        // still pointing into depth. Start the next gait from that same edge.
        public void EndSkin(EdgeProjection far,EdgeProjection near){
            valid=left==Count&&right==Count&&finger==22;
            if(!valid||(!far.Active&&!near.Active))return;
            for(int j=0;j<lastGrip.Length;j++){
                lastGrip[j].x=(j<Count?far:near).At(lastGrip[j].x);
            }
        }
    }
}
