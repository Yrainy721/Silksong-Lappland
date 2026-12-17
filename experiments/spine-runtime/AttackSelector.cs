using System;
using System.IO;
using System.Collections.Generic;
using UnityEngine;

namespace Lappland.Live {
    // The normal attack and its body use opposite altAttack values. These IDs
    // name the hitbox chosen before that flag changes, not the sprite clip.
    internal enum Strike : byte {
        None, Normal, Alternate, Up, Down, AlternateDown, Wall, Dash, DashAlt, Charge, Recoil, Spin, SpinRage,
        DownNew, DrillCharged, DashCharged, Revenge, DashUpper
    }

    internal struct ReachScale {
        public Vector2 axes;
        public Vector2 shift;
        public bool hasEffect;
        public float effectTime;
        public bool Same(ReachScale other){
            return axes==other.axes&&shift==other.shift&&hasEffect==other.hasEffect&&effectTime==other.effectTime;
        }
    }

    // Weights are zero over the grip, guard, hands and the entire spare blade.
    // The two columns project local attack axes into character space, including
    // flipped and rotated hitboxes (e.g. Wanderer up and alternate down).
    internal sealed class Blade {
        struct End {
            public Vector2 x,y;
            public float weight;
            public End(BinaryReader r){
                x=new Vector2(r.ReadSingle(),r.ReadSingle());
                y=new Vector2(r.ReadSingle(),r.ReadSingle());
                weight=r.ReadSingle();
            }
            public Vector2 Delta(ReachScale scale){
                return x*scale.axes.x+y*scale.axes.y+scale.shift*weight;
            }
        }
        readonly int[] indices;
        readonly float[] material;
        readonly End start,end;
        public Blade(BinaryReader r,int size){
            int count=r.ReadUInt16();
            if(count<1||count>size)throw new InvalidDataException("Blade count");
            indices=new int[count];material=new float[count];
            for(int i=0;i<count;i++){
                indices[i]=r.ReadUInt16();material[i]=r.ReadSingle();
                if(indices[i]>=size||!(material[i]>=0&&material[i]<1.5f))
                    throw new InvalidDataException("Blade vertex");
            }
            start=new End(r);end=new End(r);
        }
        public void Apply(Vector3[] mesh,float t,float sx,float sy,ReachScale scale,float cosine=1f,float sine=0f){
            Vector2 delta=Vector2.LerpUnclamped(start.Delta(scale),end.Delta(scale),t);
            if(cosine!=1f||sine!=0f)
                delta=new Vector2(cosine*delta.x-sine*delta.y,sine*delta.x+cosine*delta.y);
            Vector3 d=new Vector3(-delta.x*sx/64f,-delta.y*sy/64f,0);
            for(int i=0;i<indices.Length;i++)mesh[indices[i]]+=d*material[i];
        }
    }

    // Read-only. Never resize a game object, collider or original effect.
    internal sealed class AttackSelector {
        HeroController.ConfigGroup group;
        GameObject root;
        int crest;
        Strike route;
        GameObject attack;
        tk2dSpriteAnimator trail;
        MeshRenderer trailRenderer;
        SpriteRenderer chargeSprite;
        Animator chargeClock;
        Sprite seenFlash;
        int chargeCell;
        PolygonCollider2D poly,second,originalDown,newDown,normalDash,strongDash;
        readonly List<Vector2> points=new List<Vector2>(32);

        public void Clear(){
            group=null;root=null;attack=null;poly=null;second=null;route=Strike.None;crest=0;
            trail=null;trailRenderer=null;chargeSprite=null;chargeClock=null;seenFlash=null;chargeCell=-1;
            originalDown=null;newDown=null;normalDash=null;strongDash=null;
        }
        public int Identify(HeroController.ConfigGroup next,bool rage){
            if(next==null||!next.ActiveRoot){Clear();return 0;}
            if(!ReferenceEquals(next,group)||root!=next.ActiveRoot){
                Clear();group=next;root=next.ActiveRoot;
                string name=root.name;
                crest=name=="Default"?1:name=="Wanderer"?2:name=="Warrior"?3:name=="Shaman"?4:
                    name=="Toolmaster"?6:name=="Witch"?7:name=="Seafarer"?8:name=="Scythe"?12:0;
                if(crest==6||crest==7){
                    originalDown=Shape(group.DownSlashObject);newDown=Shape(Child("DownSlash New"));
                    if(crest==6){
                        normalDash=Shape(group.DashStab);strongDash=Shape(Child("Dash Stab Charged"));
                    }
                }
            }
            if(crest==3||crest==5){
                int mode=rage?5:3;
                if(mode!=crest){crest=mode;route=Strike.None;attack=null;poly=null;second=null;}
            }
            return crest;
        }
        GameObject Child(string name){
            var t=root.transform.Find(name);
            return t?t.gameObject:null;
        }
        static PolygonCollider2D Shape(GameObject obj){
            return obj?obj.GetComponent<PolygonCollider2D>():null;
        }
        // The same animation can drive the normal or powered dash.
        // Some states still use a different polygon for a down strike.
        // Read the active object on every sample, even under hitstop.
        public int TrackGroup(string clip){
            if(crest==6&&clip=="Dash Attack"&&strongDash&&
                (Active(strongDash)||(!Active(normalDash)&&strongDash.gameObject.activeInHierarchy&&
                (!normalDash||!normalDash.gameObject.activeInHierarchy))))return 9;
            if((crest==6||crest==7)&&(clip=="DownSpike"||(crest==6&&clip=="Drill Grind"))&&
               Active(originalDown)&&!Active(newDown))return crest==6?10:11;
            return crest;
        }
        GameObject DashChild(string name){
            if(!group.DashStab)return null;
            var t=group.DashStab.transform.Find(name);
            return t?t.gameObject:null;
        }
        void Bind(Strike kind){
            route=kind;attack=null;poly=null;second=null;
            switch(kind){
                case Strike.Normal: attack=crest==5?Child("Slash Rage"):group.NormalSlashObject;break;
                case Strike.Alternate: attack=crest==5?Child("AltSlash Rage"):group.AlternateSlashObject;break;
                case Strike.Up: attack=crest==5?Child("UpSlash Rage"):group.UpSlashObject;break;
                case Strike.Down: attack=crest==8?Child("Downstab"):group.DownSlashObject;break;
                case Strike.DownNew: attack=Child("DownSlash New");break;
                case Strike.DrillCharged: attack=Child("DownSlash New Charged");break;
                case Strike.DashCharged: attack=Child("Dash Stab Charged");break;
                case Strike.DashUpper: attack=Child("DashUpper Slash");break;
                case Strike.Revenge: attack=Child("RevengeSlash");break;
                case Strike.AlternateDown: attack=group.AltDownSlashObject;break;
                case Strike.Wall: attack=crest==5?Child("WallSlash Rage"):group.WallSlashObject;break;
                case Strike.Dash:
                    if(crest==7)attack=DashChild("Dash Stab 1");
                    else if(crest==8)attack=Child("Dash Stab");
                    else if(crest>=3&&crest<=5)attack=Child(crest==5?"DashSlash Rage":"DashSlash");
                    else attack=group.DashStab;
                    break;
                case Strike.Spin: attack=Child("SpinSlash");break;
                case Strike.SpinRage: attack=Child("SpinSlashRage");break;
                case Strike.DashAlt: attack=crest==7?DashChild("Dash Stab 2"):group.DashStabAlt;break;
                case Strike.Charge: attack=group.ChargeSlash;break;
                case Strike.Recoil:
                    var t=root.transform.Find("RecoilStab");
                    if(t)attack=t.gameObject;
                    break;
            }
            if(!attack)return;
            if(crest==12){
                if(kind==Strike.Charge){
                    chargeSprite=attack.GetComponent<SpriteRenderer>();
                    chargeClock=attack.GetComponent<Animator>();
                    seenFlash=null;chargeCell=-1;
                }else{
                    trail=attack.GetComponent<tk2dSpriteAnimator>();
                    trailRenderer=attack.GetComponent<MeshRenderer>();
                    poly=Shape(attack);
                }
                return;
            }
            if(kind==Strike.Charge&&crest==1){
                var first=attack.transform.Find("slash 01");
                var last=attack.transform.Find("slash 02");
                if(first)poly=first.GetComponent<PolygonCollider2D>();
                if(last)second=last.GetComponent<PolygonCollider2D>();
            }else if(kind==Strike.Charge&&crest==4){
                var damager=attack.transform.Find("damager");
                if(damager)poly=damager.GetComponent<PolygonCollider2D>();
            }else if(kind==Strike.Charge&&crest>=6){
                string path=crest==6?"damager/damager front":crest==7?"damager 01":"slash 01";
                var first=attack.transform.Find(path);
                if(first)poly=first.GetComponent<PolygonCollider2D>();
                if(crest==7){
                    var other=attack.transform.Find("damager 02");
                    if(other)second=other.GetComponent<PolygonCollider2D>();
                }
            }else poly=attack.GetComponent<PolygonCollider2D>();
        }
        static bool Active(PolygonCollider2D shape){
            return shape&&shape.enabled&&shape.gameObject.activeInHierarchy;
        }
        static bool Valid(Vector2 v){return v.x>.5f&&v.x<1.9f&&v.y>.5f&&v.y<1.9f;}
        // Charged attacks can have separate animated children. Read only
        // the currently enabled damage polygon, never the clash trigger.
        float ChargeRatio(PolygonCollider2D shape,float original){
            if(original<=0||!Active(shape)||shape.pathCount==0)return 0f;
            var local=root.transform.worldToLocalMatrix*shape.transform.localToWorldMatrix;
            Vector2 offset=shape.offset;
            points.Clear();shape.GetPath(0,points);
            float x=0f;
            for(int i=0;i<points.Count;i++)x=Mathf.Min(x,local.MultiplyPoint3x4(points[i]+offset).x);
            return -x*64f/original;
        }
        // An independent effect clock can be partway through a cell while
        // the body is on a repeated sprite. Read it without seeking it.
        bool ReadEffect(Slot cell,ref ReachScale sample){
            if(!attack.activeInHierarchy)return false;
            if(route==Strike.Charge){
                if(!chargeSprite||!chargeSprite.enabled||!chargeSprite.sprite)return false;
                if(seenFlash!=chargeSprite.sprite){
                    seenFlash=chargeSprite.sprite;
                    string name=seenFlash.name;
                    const string prefix="attack_charge_slash_effect_scythe";
                    int number;
                    chargeCell=name.StartsWith(prefix,StringComparison.Ordinal)&&
                        int.TryParse(name.Substring(prefix.Length),out number)?number-2:-1;
                }
                if(chargeCell<0||chargeCell>=5)return false;
                float t=chargeCell+.5f;
                if(chargeClock&&chargeClock.isActiveAndEnabled&&chargeClock.isInitialized&&chargeClock.layerCount>0){
                    float raw=chargeClock.GetCurrentAnimatorStateInfo(0).normalizedTime*6f;
                    t=Mathf.Clamp(raw,chargeCell,chargeCell+.99999f);
                }
                sample.hasEffect=true;sample.effectTime=t;
                return true;
            }
            if(!trail||!trailRenderer||!trailRenderer.enabled)return false;
            var clip=trail.CurrentClip;
            if(clip==null||clip.name!=cell.guide.effect||clip.frames==null)return false;
            int frame=trail.CurrentFrame;
            if(frame<0||frame>=clip.frames.Length)return false;
            float tick=trail.ClipTimeSeconds*(trail.ClipFps>0f?trail.ClipFps:clip.fps);
            if(!(tick>=0f)||float.IsInfinity(tick))return false;
            sample.hasEffect=true;
            sample.effectTime=Mathf.Clamp(tick,frame,frame+.99999f);
            return true;
        }
        public ReachScale Measure(Slot cell,bool gameplay){
            if(route!=cell.route||!attack)Bind(cell.route);
            ReachScale adjustment=new ReachScale();
            if(!attack)return adjustment;
            bool showing=crest==12&&ReadEffect(cell,ref adjustment);
            if(crest==12&&route==Strike.Charge){
                // Its normal Animator holds this effect in scene space.
                // Track the actual displacement only during the swing.
                if(showing){
                    var offset=cell.position-(Vector2)attack.transform.localPosition;
                    if(offset.sqrMagnitude<9f)adjustment.shift=offset*64f;
                }
                return adjustment;
            }
            bool spin=route==Strike.Spin||route==Strike.SpinRage;
            if(route==Strike.Charge&&(crest==1||crest>=6)){
                float ratio=Mathf.Max(ChargeRatio(poly,cell.chargeA),ChargeRatio(second,cell.chargeB));
                if(ratio>.55f&&ratio<1.55f)adjustment.axes.x=ratio-1f;
                return adjustment;
            }
            if(Active(poly)||showing){
                Vector3 s=attack.transform.localScale;
                var ratio=new Vector2(s.x/cell.scale.x,s.y/cell.scale.y);
                if(Valid(ratio))adjustment.axes=ratio-Vector2.one;
                // A Shaman disc continues for up to seven world units.
                // Keep the sword at release, including the first sub-unit.
                if(crest!=4&&!spin){
                    Vector2 delta=cell.position-(Vector2)attack.transform.localPosition;
                    if(crest==7&&(route==Strike.Dash||route==Strike.DashAlt)){
                        Vector3 parent=attack.transform.parent.localScale;
                        delta=new Vector2(delta.x*parent.x,delta.y*parent.y);
                    }
                    if(delta.sqrMagnitude<1.0f)adjustment.shift=delta*64f;
                }
            }else if(gameplay&&(cell.longNeedle||spin||cell.needleOverride.x>0f)){
                // Anticipation and recovery can outlive the enabled collider.
                // Follow the same fallback as NailAttackBase.OnSlashStarting.
                var tool=GlobalSettings.Gameplay.LongNeedleTool;
                if(tool&&tool.IsEquipped){
                    Vector2 k=spin?new Vector2(1.1f,1.1f):GlobalSettings.Gameplay.LongNeedleMultiplier;
                    // Witch overrides are absolute scales in the attack's
                    // local axes. The bank stores the signed ratio.
                    if(cell.needleOverride.x>0f)k=cell.needleOverride;
                    else if(route==Strike.Up)k=new Vector2(k.y,k.x);
                    if(Valid(k))adjustment.axes=k-Vector2.one;
                }
            }
            return adjustment;
        }
    }
}
