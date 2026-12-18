// Arms are solved after body motion and foot placement. All rotations
// below are actor-local. Unity remains the only source of the facing flip.
using UnityEngine;
namespace Lappland.Live {
    // Preserve the guard when the previous swing used an extended needle.
    // A turn into depth can foreshorten the entire weapon beyond the grip.
    internal struct EdgeProjection {
        readonly float start,factor;
        public EdgeProjection(float depth,float tip){
            start=depth>1f?Mathf.Max(10f,tip*.54f):10f;
            factor=depth<=1f||tip<=10f?depth:(10f+depth*(tip-10f)-start)/(tip-start);
        }
        public bool Active {get{return factor!=1f;}}
        public float At(float x){return x>start&&Active?start+(x-start)*factor:x;}
    }
    internal sealed partial class MotionDynamics {
        internal GuardGeometry guard;
        struct ArmFrame {
            public Transform2 top,elbow,hand,blade;
            public float reach;
            public ArmFrame(Transform2[] p,int id,int sword,float extent){
                top=p[id];elbow=p[id+1];hand=p[id+10];blade=p[sword];reach=extent;
            }
        }
        ArmFrame prevA,prevB,startA,startB;
        float armClock,armSpan,wakeTurn,wakeVelocity,gripCos,gripSin;
        int finger;
        bool armReady,guarding,lastGuard,harpoon;
        float drawIn;
        float depthA=1f,depthB=1f;
        EdgeProjection farEdge,nearEdge;
        void ResetArms(){
            armClock=armSpan=wakeTurn=wakeVelocity=0f;armReady=lastGuard=harpoon=false;drawIn=0f;
        }
        static float Bearing(Transform2 b){return Mathf.Atan2(b.s,b.c)*Mathf.Rad2Deg;}
        static Transform2 TurnLink(Transform2 link,float angle){
            link.c=Mathf.Cos(angle*R);link.s=Mathf.Sin(angle*R);return link;
        }
        // Rebuild the children from the displayed parent's delta, so the
        // elbow never folds flat during a near-opposite sword direction.
        static Transform2 FollowLink(Transform2 from,Transform2 to,Transform2 child){
            float c=from.c*to.c+from.s*to.s,s=from.c*to.s-from.s*to.c;
            float x=child.x-from.x,y=child.y-from.y;
            child.x=to.x+x*c-y*s;
            child.y=to.y+x*s+y*c;
            return child;
        }
        void ReachGuard(int shoulder,int sword,float upper,float lower,float blade){
            int wrist=shoulder+10;
            var a=pose[shoulder];var b=pose[shoulder+1];
            var u=TurnLink(a,upper);
            var v=TurnLink(FollowLink(a,u,b),lower);
            pose[shoulder]=u;pose[shoulder+1]=v;
            pose[wrist]=FollowLink(b,v,pose[wrist]);
            guard.Aim(pose,wrist,sword,blade);
        }
        void FlightGuard(){
            float key=slot+time;
            bool roll=clip=="Double Jump";
            // Keep the two blades separated as the knees rise. The bright
            // sword leads the cut. The dark sword covers the lower opening.
            float rise=Accents?Mathf.Clamp(vertical,-1f,1f):0f;
            float pace=Accents?flow:0f;
            float drift=Accents?Mathf.Sin(flightClock*7.6f)*Ease(flightClock*7f):0f;
            float turn=Accents?wakeTurn:0f;
            float leap=clip=="Airborne"||clip=="Hop"?1f-Ease(key/(smallJump?1.3f:2.1f)):0f;
            float tuck=roll?Ease((key-.6f)/2.3f)*(1f-Ease((key-5.65f)/3.2f)):0f;
            float angle=roll?Mathf.DeltaAngle(-90f,Bearing(pose[5])):0f;
            if(roll)angle*=Ease(key/1.8f)*(1f-Ease((key-8.3f)/2.3f));
            float lift=rise*6.4f+pace*2.2f+drift*2.2f;
            ReachGuard(12,23,angle+43f+17f*leap-lift*.9f+19f*tuck+turn*7f,
                angle-6f+23f*leap-lift+16f*tuck+turn*9f,
                angle-15f+21f*leap-1.37f*lift+19f*tuck+turn*13f);
            ReachGuard(28,25,angle+101f+3f*leap+lift*.37f+9f*tuck-turn*6f,
                angle+68f+5f*leap-lift*.45f+7f*tuck-turn*5f,
                angle+15f+5f*leap-lift*.52f+8f*tuck-turn*5f);
            depthA=.83f-.29f*tuck;depthB=.97f-.33f*tuck;
        }
        // Anchor both grips in front of the actor. The bright blade casts
        // along the line while the dark blade stays below the casting hand.
        // Use clip time, including the held one-key dash, never wall time.
        void HarpoonGuard(){
            float key=slot+time,load=0f,cast,pull;
            if(clip=="Harpoon Antic"){
                float release=Ease((key-1.8f)/1.2f);
                load=Ease(key/1.5f)*(1f-release);
                cast=.45f*release;pull=0f;
            }else if(clip=="Harpoon Throw"){
                cast=.45f+.55f*Ease(key/.75f);
                pull=Ease((key-1.35f)/1.65f);
            }else if(clip=="Harpoon Dash"){
                cast=pull=1f;
            }else{
                // Catch Back is already mirrored by the actor.
                cast=1f-Ease(key/1.8f);
                pull=1f-Ease(key/1.1f);
            }
            // Running and air-dashing carry the blades behind the actor.
            // Draw the elbows in and turn the blades through depth before
            // extending. Never interpolate an entire half-turn across the face.
            float draw=drawIn*(1f-Ease(key/1.6f));
            float upper=Mathf.Lerp(43f+35f*load-26f*cast-17f*pull,111f,draw);
            float lower=Mathf.Lerp(-6f-17f*load-4f*cast-5f*pull,2f,draw);
            float aim=Mathf.Lerp(-15f-15f*load+11f*cast-pull,-6f,draw);
            ReachGuard(12,23,upper,lower,aim);
            // In the planted catch the foreshortened upper arm is only
            // five units long. Clear the chin using the actual solved reach.
            float floor=pose[6].y+32f*pose[6].s+46f;
            if(pose[22].y<floor){
                Vector2 arm=Point(pose[22])-Point(pose[12]);
                float goal=Mathf.Asin(Mathf.Clamp((floor-pose[12].y)/Mathf.Max(1f,arm.magnitude),-.9f,.9f));
                float turn=Mathf.Clamp((goal-Mathf.Atan2(arm.y,arm.x))*Mathf.Rad2Deg,0f,44f);
                ReachGuard(12,23,upper+turn,lower+turn,aim);
            }
            float lift=clip=="Harpoon Antic"?Ease((pose[28].y+10f)/12f):0f;
            ReachGuard(28,25,Mathf.Lerp(101f+7f*load-4f*cast-3f*pull-36f*lift,96f,draw),
                Mathf.Lerp(68f-7f*load-4f*cast-11f*pull-48f*lift,42f,draw),
                Mathf.Lerp(15f+8f*load+4f*cast+pull-8f*lift,23f,draw));
            depthA=Mathf.Lerp(.83f-.10f*load+.12f*cast,.58f,draw);
            depthB=Mathf.Lerp(.97f-.05f*load-.10f*cast-.08f*pull,.70f,draw);
        }
        struct ArmArc {public float upper,elbow,wrist,sword;}
        ArmArc swingA,swingB;
        void StepArms(string next,bool changed,bool crossed,float dt){
            bool afterHook=harpoon;
            harpoon=GuardGeometry.IsHarpoon(next);
            if(changed)drawIn=next=="Harpoon Antic"&&armReady&&!afterHook&&
                (previousType==Gait||previousType==Burst)?Ease(-Mathf.Min(prevA.blade.c,prevB.blade.c)):0f;
            guarding=harpoon||type==Flight||next=="Double Jump";
            bool exit=previousType==Hit&&(Core(type)||guarding)&&Accents;
            bool stepOut=(Ground(previousType)&&type==Burst)||(previousType==Burst&&Ground(type));
            bool fromAir=lastGuard&&!guarding&&Core(type);
            bool draw=guarding&&!lastGuard&&(Ground(previousType)||previousType==Burst);
            bool landing=previousType==Land&&type==Gait;
            // A fresh cast must not inherit a reversed dash or a projected
            // attack blade. On exit, recover from the actual displayed tips.
            if(harpoon||!armReady||type==Hit||(!guarding&&!Core(type))||(changed&&ground.Mixing)){
                armSpan=0f;
            }else if(exit||fromAir||draw||landing||stepOut||afterHook){
                startA=prevA;startB=prevB;
                swingA=swingB=new ArmArc();
                if(exit){
                    float reach=Mathf.Max(prevA.reach,prevB.reach);
                    float extra=.026f*Ease((reach-135f)/70f);
                    armSpan=guarding?.105f+.6f*extra:.126f+extra;
                }else if(draw&&previousType==Slow)armSpan=.086f;
                else if(previousType==Burst&&Ground(type))armSpan=.088f;
                else armSpan=type==Burst?.116f:.122f;
                armClock=0f;
            }else if(armSpan>0f){
                armClock+=dt;
                if(armClock>=armSpan)armSpan=0f;
            }
            if(!guarding)wakeTurn=wakeVelocity=0f;
            else if(crossed&&lastGuard){
                // Reverse the impulse without snapping an unfinished turn
                // back to zero. Keep the body facing the live input.
                wakeVelocity=(vertical<-.1f?-53f:53f)-22f*wakeTurn;
            }else{
                float d=Mathf.Exp(-22f*dt),v=wakeVelocity+22f*wakeTurn;
                wakeTurn=(wakeTurn+dt*v)*d;
                wakeVelocity=(wakeVelocity-dt*22f*v)*d;
            }
            lastGuard=guarding;
        }
        // Unwrap against the start of this recovery. When a run cycle
        // crosses 180 degrees, a short interpolation must not reverse mid-cut.
        static float Arc(float angle,float goal,float previous){
            float delta=Mathf.DeltaAngle(angle,goal);
            if(previous!=0f)delta=previous+Mathf.DeltaAngle(previous,delta);
            return delta;
        }
        static Transform2 GripPivot(Transform2 hand,Transform2 blade,bool far){
            float x=far?6.35f:8.65f,y=far?-5f:0f;
            blade.x=hand.x+x*hand.c-y*hand.s;
            blade.y=hand.y+x*hand.s+y*hand.c;
            return blade;
        }
        float MixArm(ArmFrame from,int id,int blade,float depth,float edge,float t,ref ArmArc track){
            int wrist=id+10;
            var a=pose[id];var b=pose[id+1];var h=pose[wrist];var w=pose[blade];
            float first=Bearing(from.top),second=Bearing(from.elbow),fist=Bearing(from.hand);
            track.upper=Arc(first,Bearing(a),track.upper);
            track.elbow=Arc(second,Bearing(b),track.elbow==0f?track.upper:track.elbow);
            track.wrist=Arc(fist,Bearing(h),track.wrist==0f?track.elbow:track.wrist);
            Transform2 u=TurnLink(a,first+track.upper*t);
            // The shoulder stays under the jacket. Limit how much of a
            // previous airborne translation can follow into a planted pose.
            var delta=Vector2.ClampMagnitude(Point(from.top)-Point(a),13f)*(1f-t);
            u.x+=delta.x;u.y+=delta.y;
            var v=TurnLink(FollowLink(a,u,b),second+track.elbow*t);
            var hand=TurnLink(FollowLink(b,v,h),fist+track.wrist*t);
            float old=Bearing(from.blade);
            float arc=track.sword=Arc(old,Bearing(w),track.sword);
            bool far=id==12;
            // Wrist rotation and blade rotation are independent. Pivot the
            // sword about the palm, not the art origin near the crossguard.
            var end=TurnLink(w,old+t*arc);
            var sword=FollowLink(GripPivot(h,w,far),GripPivot(hand,end,far),end);
            if(far){
                float d=((old+t*arc-Bearing(w))-(fist+track.wrist*t-Bearing(h)))*R;
                gripCos=Mathf.Cos(d);gripSin=Mathf.Sin(d);finger=0;
            }
            pose[id]=u;pose[id+1]=v;pose[wrist]=hand;pose[blade]=sword;
            // Interpolate the visible length, including the equipped needle.
            // Only the edge may shorten. The fingers stay on a rigid hilt.
            float span=Mathf.Max(edge-10f,8f);
            float length=Mathf.Lerp(Mathf.Clamp(from.reach-10f,4f,span*2.35f),span*depth,t);
            float swing=Ease((Mathf.Abs(arc)-52f)/104f);
            length*=1f-.71f*swing*(4f*t*(1f-t));
            if(Ground(type)&&sword.s>.001f)
                length=Mathf.Min(length,Mathf.Max((97f-sword.y)/sword.s-10f,12f));
            return length/span;
        }
        public bool Arms(Segment seg,float t){
            depthA=depthB=1f;
            finger=-1;
            farEdge=nearEdge=new EdgeProjection(1f,132f);
            if(type==0&&!guarding){armReady=false;return false;}
            guard.Locate(seg);
            bool forward=guarding&&seg.guard!=null;
            if(forward){
                if(harpoon)HarpoonGuard();else FlightGuard();
            }
            Bind[] weights=forward?seg.guard:seg.binds;
            float reachA=seg.far.Reach(weights,t),reachB=seg.near.Reach(weights,t);
            if(armSpan>0f&&type!=Hit){
                depthA=MixArm(startA,12,23,depthA,reachA,Ease(armClock/armSpan),ref swingA);
                depthB=MixArm(startB,28,25,depthB,reachB,Ease(armClock/(armSpan*.92f)),ref swingB);
            }
            farEdge=new EdgeProjection(depthA,reachA);
            nearEdge=new EdgeProjection(depthB,reachB);
            prevA=new ArmFrame(pose,12,23,reachA);
            prevB=new ArmFrame(pose,28,25,reachB);
            armReady=true;
            ground.Save(pose);
            return forward;
        }
        static void Remember(ref ArmFrame arm,BladeEnd end,Vector3[] mesh,float x,float y,float side){
            if(end.vertex<=0)return;
            var v=mesh[end.vertex-1];
            float dx=v.x*x-arm.blade.x,dy=v.y*y-arm.blade.y;
            float square=dx*dx+dy*dy;
            if(square<100f||square>400f*400f)return;
            arm.reach=Mathf.Sqrt(square-side*side);
            // Recover the rendered angle after the crest-specific projection.
            // The point is a few pixels off the local axis on both textures.
            arm.blade.c=(arm.reach*dx+side*dy)/square;
            arm.blade.s=(arm.reach*dy-side*dx)/square;
        }
        public void RememberTips(Segment seg,Vector3[] mesh,float sx,float sy){
            if(!armReady||Mathf.Abs(sx)<.0001f||Mathf.Abs(sy)<.0001f)return;
            float x=-64f*seg.orientation/sx,y=-64f/sy;
            Remember(ref prevA,seg.far,mesh,x,y,-3.2f);
            Remember(ref prevB,seg.near,mesh,x,y,-6.4f);
        }
        public void FinishGrip(){ground.EndSkin(farEdge,nearEdge);}
        public void TurnFingers(ref float x,ref float y){
            if(finger<0||finger++<10)return;
            float dx=x-6.35f,dy=y+5f;
            x=6.35f+dx*gripCos-dy*gripSin;
            y=-5f+dx*gripSin+dy*gripCos;
        }
        public void ProjectBlade(int bone,ref float x){
            x=(bone==23?farEdge:nearEdge).At(x);
        }
    }
}
