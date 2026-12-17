using System;
using System.IO;
using UnityEngine;

namespace Lappland.Live {
    // The two clocks are independent: e.g. the first two attacks have a
    // 20 Hz body, a 24 Hz trail and an optional attack speed multiplier.
    internal sealed class ReaperGuide {
        struct Control {
            public float tick,weight;
            public Vector2 tip;
        }
        public readonly string effect;
        public readonly float rate,delay;
        readonly Control[] curve;
        public ReaperGuide(BinaryReader reader){
            effect=SkeletonBank.Text(reader);
            rate=reader.ReadSingle();delay=reader.ReadSingle();
            int n=reader.ReadByte();
            if(n<2||!(rate>0f&&rate<10f))throw new InvalidDataException("Reaper curve");
            curve=new Control[n];
            for(int j=0;j<n;j++){
                curve[j]=new Control{tick=reader.ReadSingle(),
                    tip=new Vector2(reader.ReadSingle(),reader.ReadSingle()),weight=reader.ReadSingle()};
                if(j>0&&curve[j-1].tick>=curve[j].tick)throw new InvalidDataException("Reaper clock");
            }
        }
        public Vector2 Goal(Slot slot,float fraction,ReachScale sample){
            float time=(slot.index+fraction-delay)*rate;
            if(sample.hasEffect)time=sample.effectTime;
            int j=1;
            while(j<curve.Length-1&&curve[j].tick<time)j++;
            Control a=curve[j-1],b=curve[j];
            float f=Mathf.InverseLerp(a.tick,b.tick,time);
            Vector2 target=Vector2.LerpUnclamped(a.tip,b.tip,f);
            Vector2 axes=sample.axes;
            // The original up slash object has a -90 degree rotation.
            // Reproject its measured local scale back into player axes.
            if(slot.route==Strike.Up)axes=new Vector2(axes.y,axes.x);
            Vector2 delta=Vector2.Scale(target+slot.position*64f,axes)+sample.shift;
            return target+delta*Mathf.LerpUnclamped(a.weight,b.weight,f);
        }
    }

    // Interpolate the hand with the rest of the skeleton. Turn and extend
    // the blade about its real grip texel after skinning. This preserves
    // the width, both sides of a split hilt and the original draw order.
    internal sealed class ReaperSword {
        struct Anchor {
            int a,b,c;
            float s,t,r;
            public Anchor(BinaryReader reader,int size){
                a=reader.ReadUInt16();s=reader.ReadSingle();
                b=reader.ReadUInt16();t=reader.ReadSingle();
                c=reader.ReadUInt16();r=reader.ReadSingle();
                if(a>=size||b>=size||c>=size||Math.Abs(s+t+r-1f)>.0001f)
                    throw new InvalidDataException("Reaper anchor");
            }
            public Vector3 Point(Vector3[] mesh){
                return mesh[a]*s+mesh[b]*t+mesh[c]*r;
            }
        }
        struct Vertex {
            public int id;
            public float slide;
            public Vector2 first,last;
        }
        readonly Anchor grip,tip;
        readonly Vertex[] vertices;
        public ReaperSword(BinaryReader reader,int size){
            grip=new Anchor(reader,size);tip=new Anchor(reader,size);
            int count=reader.ReadUInt16();
            if(count<3||count>size)throw new InvalidDataException("Reaper sword size");
            vertices=new Vertex[count];
            for(int j=0;j<count;j++){
                var v=new Vertex{id=reader.ReadUInt16(),slide=reader.ReadSingle(),
                    first=new Vector2(reader.ReadSingle(),reader.ReadSingle()),
                    last=new Vector2(reader.ReadSingle(),reader.ReadSingle())};
                if(v.id>=size||v.slide<0||v.slide>2f)throw new InvalidDataException("Reaper sword data");
                vertices[j]=v;
            }
        }
        public Vector3 Tip(Vector3[] mesh){return tip.Point(mesh);}
        public Vector3 Grip(Vector3[] mesh){return grip.Point(mesh);}
        public void Apply(Vector3[] mesh,float fraction,float sx,float sy,Vector2 target){
            if(Mathf.Abs(sx)<.0001f||Mathf.Abs(sy)<.0001f)return;
            Vector3 hand=grip.Point(mesh);
            float dx=target.x+hand.x*64f/sx,dy=target.y+hand.y*64f/sy;
            float length=Mathf.Sqrt(dx*dx+dy*dy);
            if(length<8f)return;
            float c=dx/length,s=dy/length;
            for(int j=0;j<vertices.Length;j++){
                Vertex v=vertices[j];
                Vector2 p=Vector2.LerpUnclamped(v.first,v.last,fraction);
                float x=p.x+v.slide*length;
                mesh[v.id]=new Vector3(hand.x-(c*x-s*p.y)*sx/64f,hand.y-(s*x+c*p.y)*sy/64f,0);
            }
        }
    }
}
