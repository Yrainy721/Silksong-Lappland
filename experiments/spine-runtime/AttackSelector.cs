using System;
using System.IO;
using System.Collections.Generic;
using UnityEngine;

namespace Lappland.Live {
    // The normal attack and its body use opposite altAttack values. These IDs
    // name the hitbox chosen before that flag changes, not the sprite clip.
    internal enum Strike : byte {
        None, Normal, Alternate, Up, Down, AlternateDown, Wall, Dash, DashAlt, Charge, Recoil
    }

    internal struct ReachScale {
        public Vector2 axes;
        public Vector2 shift;
        public bool Same(ReachScale other){return axes==other.axes&&shift==other.shift;}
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
        public void Apply(Vector3[] mesh,float t,float sx,float sy,ReachScale scale){
            Vector2 delta=Vector2.LerpUnclamped(start.Delta(scale),end.Delta(scale),t);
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
        PolygonCollider2D poly,second;
        readonly List<Vector2> points=new List<Vector2>(32);

        public void Clear(){
            group=null;root=null;attack=null;poly=null;second=null;route=Strike.None;crest=0;
        }
        public int Identify(HeroController.ConfigGroup next){
            if(next==null||!next.ActiveRoot){Clear();return 0;}
            if(!ReferenceEquals(next,group)||root!=next.ActiveRoot){
                Clear();group=next;root=next.ActiveRoot;
                string name=root.name;
                crest=name=="Default"?1:(name=="Wanderer"?2:0);
            }
            return crest;
        }
        void Bind(Strike kind){
            route=kind;attack=null;poly=null;second=null;
            switch(kind){
                case Strike.Normal: attack=group.NormalSlashObject;break;
                case Strike.Alternate: attack=group.AlternateSlashObject;break;
                case Strike.Up: attack=group.UpSlashObject;break;
                case Strike.Down: attack=group.DownSlashObject;break;
                case Strike.AlternateDown: attack=group.AltDownSlashObject;break;
                case Strike.Wall: attack=group.WallSlashObject;break;
                case Strike.Dash: attack=group.DashStab;break;
                case Strike.DashAlt: attack=group.DashStabAlt;break;
                case Strike.Charge: attack=group.ChargeSlash;break;
                case Strike.Recoil:
                    var t=root.transform.Find("RecoilStab");
                    if(t)attack=t.gameObject;
                    break;
            }
            if(!attack)return;
            if(kind==Strike.Charge&&crest==1){
                var first=attack.transform.Find("slash 01");
                var last=attack.transform.Find("slash 02");
                if(first)poly=first.GetComponent<PolygonCollider2D>();
                if(last)second=last.GetComponent<PolygonCollider2D>();
            }else poly=attack.GetComponent<PolygonCollider2D>();
        }
        static bool Active(PolygonCollider2D shape){
            return shape&&shape.enabled&&shape.gameObject.activeInHierarchy;
        }
        static bool Valid(Vector2 v){return v.x>.5f&&v.x<1.9f&&v.y>.5f&&v.y<1.9f;}
        // Hunter's charged attack has separate animated children. Read only
        // the currently enabled damage polygon, never the clash trigger.
        float ChargeRatio(PolygonCollider2D shape,float original){
            if(!Active(shape)||shape.pathCount==0)return 0f;
            var local=root.transform.worldToLocalMatrix*shape.transform.localToWorldMatrix;
            Vector2 offset=shape.offset;
            points.Clear();shape.GetPath(0,points);
            float x=0f;
            for(int i=0;i<points.Count;i++)x=Mathf.Min(x,local.MultiplyPoint3x4(points[i]+offset).x);
            return -x*64f/original;
        }
        public ReachScale Measure(Slot cell,bool gameplay){
            if(route!=cell.route||!attack)Bind(cell.route);
            ReachScale adjustment=new ReachScale();
            if(!attack)return adjustment;
            if(route==Strike.Charge&&crest==1){
                float ratio=Mathf.Max(ChargeRatio(poly,cell.chargeA),ChargeRatio(second,cell.chargeB));
                if(ratio>.55f&&ratio<1.55f)adjustment.axes.x=ratio-1f;
                return adjustment;
            }
            if(Active(poly)){
                Vector3 s=attack.transform.localScale;
                var ratio=new Vector2(s.x/cell.scale.x,s.y/cell.scale.y);
                if(Valid(ratio))adjustment.axes=ratio-Vector2.one;
                Vector2 delta=cell.position-(Vector2)attack.transform.localPosition;
                if(delta.sqrMagnitude<1.0f)adjustment.shift=delta*64f;
            }else if(gameplay&&cell.longNeedle){
                // Anticipation and recovery can outlive the enabled collider.
                // Follow the same fallback as NailAttackBase.OnSlashStarting.
                var tool=GlobalSettings.Gameplay.LongNeedleTool;
                if(tool&&tool.IsEquipped){
                    Vector2 k=GlobalSettings.Gameplay.LongNeedleMultiplier;
                    if(route==Strike.Up)k=new Vector2(k.y,k.x);
                    if(Valid(k))adjustment.axes=k-Vector2.one;
                }
            }
            return adjustment;
        }
    }
}
