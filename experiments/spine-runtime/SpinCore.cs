using System;
using System.IO;
using UnityEngine;

namespace Lappland.Live {
    // Only active for the rotating Beast attacks. The hair, tail, swords
    // and accent arcs must never drag the pivot around the player.
    internal sealed class SpinCore {
        readonly int[] core,body;
        readonly Blade left,right;
        static int[] Ranges(BinaryReader r,int size){
            int count=r.ReadUInt16();
            if(count<1||count>size)throw new InvalidDataException("Spin core");
            var data=new int[count*2];
            int prev=0;
            for(int i=0;i<data.Length;i+=2){
                int from=r.ReadUInt16(),to=r.ReadUInt16();
                if(from<prev||from>=to||to>size)throw new InvalidDataException("Spin range");
                data[i]=from;data[i+1]=to;prev=to;
            }
            return data;
        }
        public SpinCore(BinaryReader r,int size){
            left=new Blade(r,size);right=new Blade(r,size);
            core=Ranges(r,size);body=Ranges(r,size);
        }
        public void Apply(Vector3[] vertices,float t,float sx,float sy,ReachScale reach,Transform2 pivot){
            float l=float.MaxValue,r=float.MinValue,b=float.MaxValue,u=float.MinValue;
            for(int k=0;k<core.Length;k+=2){
                for(int i=core[k];i<core[k+1];i++){
                    var v=vertices[i];
                    if(v.x<l)l=v.x;if(v.x>r)r=v.x;
                    if(v.y<b)b=v.y;if(v.y>u)u=v.y;
                }
            }
            Vector3 move=new Vector3(-pivot.x*sx/64f-(l+r)*.5f,-pivot.y*sy/64f-(b+u)*.5f,0f);
            for(int k=0;k<body.Length;k+=2)
                for(int i=body[k];i<body[k+1];i++)vertices[i]+=move;
            left.Apply(vertices,t,sx,sy,reach,pivot.c,pivot.s);
            right.Apply(vertices,t,sx,sy,reach,pivot.c,pivot.s);
        }
    }
}
