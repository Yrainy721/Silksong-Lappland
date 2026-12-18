// Isolated, read-only animation replay. Sample the rendered skeleton mesh at
// stable material coordinates, not just the head or sprite centre.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEngine;
public sealed partial class LapplandQA600 {
    static readonly Vector2[] landmarks={
        new Vector2(.05615234f,.81884766f),new Vector2(.00195313f,.75f), // both sword tips
        new Vector2(.06413537f,.92236114f),new Vector2(.06589219f,.89220452f), // feet
        new Vector2(.01689603f,.99384069f),new Vector2(.10290105f,.84705985f) // hands
    };
    readonly List<Vector3> positions607=new List<Vector3>(1024);
    readonly List<Vector2> texcoords607=new List<Vector2>(1024);
    readonly int[] addresses607=new int[6];
    void ReadGround(Mesh mesh,int face,Vector2[] output){
        mesh.GetUVs(0,texcoords607);
        mesh.GetVertices(positions607);
        for(int j=0;j<addresses607.Length;j++){
            int k=addresses607[j];
            if(k>=texcoords607.Count||(texcoords607[k]-landmarks[j]).sqrMagnitude>1e-9f){
                k=0;
                while(k<texcoords607.Count&&(texcoords607[k]-landmarks[j]).sqrMagnitude>1e-9f)k++;
                if(k==texcoords607.Count)throw new Exception("Missing ground landmark "+j);
                addresses607[j]=k;
            }
            var v=positions607[k];
            output[j]=new Vector2(v.x*64f*face,-v.y*64f);
        }
        output[6]=live.MotionHead;
    }
    // Stop in any part of a stride. Quick and slow walks, full and partial
    // starts, a one-frame gap, direct reversals and early aborted turns.
    static readonly string[][] routes607={
        new[]{"Walk","Walk To Idle","Idle"},
        new[]{"Walk Q","Walk To Idle","Idle"},
        new[]{"Run","Run To Idle","Idle"},
        new[]{"Run Q","Run To Idle","Idle"},
        new[]{"Run","Run To Idle C","Idle"},
        new[]{"Run","Turn","Idle To Run Short","Run"},
        new[]{"Run","Turn Quick","Idle To Run","Run"},
        new[]{"Walk","TurnWalk","Walk"},
        new[]{"Run","Run To Idle:1","Turn Quick","Idle To Run Short","Run"},
        new[]{"Run","Run To Idle:3","Turn","Idle To Run","Run"},
        new[]{"Walk","Walk To Idle:2","TurnWalk","Walk Q"},
        new[]{"Run","Turn:1","Run"},
        new[]{"Idle","TurnToIdle","Idle"},
        new[]{"Idle","Idle To Run","Run"},
        new[]{"Idle","Idle To Run Short","Run"},
        new[]{"Idle","Turn","Idle To Run Short","Run"},
        new[]{"Run","Run To Walk","Walk","Walk To Idle","Idle"},
        new[]{"Walk","Idle To Run Short","Run"},
        new[]{"Run","Idle:0.25","Idle To Run Short","Run"},
        new[]{"Run","Run To Idle:0.6","Idle To Run Short:1","Run To Idle","Idle"},
        new[]{"Run","Run To Idle:1.7","Idle","Idle To Run","Run"}
    };
    static float Pace607(string n){
        if(n=="Run"||n=="Run Q"||n.StartsWith("Idle To Run"))return 9f;
        if(n=="Walk"||n=="Walk Q")return 4f;
        return 0f;
    }
    static string Numbers607(float[] a){return String.Join("\t",a.Select(x=>Round(x)).ToArray());}
    void GroundSuite(tk2dSpriteAnimation lib,bool accents){
        string tag=accents?"on":"off";
        int cases=0,steps=0,holds=0,extra=0;
        var pos=new Vector2[7];var prior=new Vector2[7];
        live.Dynamics=accents;
        using(var summary=new StreamWriter(Path.Combine(results,@"..\ground-"+tag+".tsv")))
        using(var detail=new StreamWriter(Path.Combine(results,@"..\stride-"+tag+".tsv"))){
        for(int route=0;route<routes607.Length;route++){
            var path=routes607[route];
            var clips=path.Select(v=>Clip(lib,v.Split(':')[0])).ToArray();
            int pivot=Array.FindIndex(path,v=>v.StartsWith("Turn"));
            int delay=pivot<0?0:1;
            int phases=path[0]=="Idle"?1:10;
            foreach(int hz in new[]{30,60,120})foreach(int sign in new[]{1,-1})
            for(int offset=-delay;offset<=delay;offset++)for(int beat=0;beat<phases;beat++){
                live.Draw(sprite,mr,null,-1,0);
                int tick=0,changes=0,mismatch=0,oldDir=0;
                float[] peak=new float[8],cut=new float[8];
                float bottom=-999f;
                bool trace=hz==60&&offset==0&&sign==1&&beat==Math.Min(phases-1,7);
                for(int c=0;c<path.Length;c++){
                    var clip=clips[c];
                    float span=clip.frames.Length;
                    if(path[c].Contains(":"))span=Number(path[c].Split(':')[1]);
                    // A full stride before the chosen interruption phase.
                    if(c==0)span=clip.frames.Length+beat+.37f;
                    int len=Math.Max(1,Mathf.CeilToInt(span*hz/clip.fps));
                    for(int z=0;z<len;z++){
                        float time=Mathf.Min(span-.0001f,z*clip.fps/hz)%clip.frames.Length;
                        int ix=(int)time;
                        bool reversed=pivot>=0&&(c>pivot||(c==pivot&&z>=offset)||(c==pivot-1&&offset<0&&z==len-1));
                        int face=sign*(reversed?-1:1);
                        var v=new Vector2(face*Pace607(clip.name),0);
                        Set(clip,ix,face>0);
                        if(!live.Draw(sprite,mr,clip,ix,time-ix,false,null,false,v,face,1f/hz))throw new Exception("Ground draw "+clip.name);
                        int actual=live.MotionDirection;
                        if(actual!=face)mismatch++;
                        if(oldDir!=0&&oldDir!=actual)changes++;
                        var mesh=live.LiveLayer.GetComponent<MeshFilter>().sharedMesh;
                        ReadGround(mesh,actual,pos);
                        bottom=Mathf.Max(bottom,Mathf.Max(pos[0].y,pos[1].y));
                        if(c!=0&&z==0){
                            var saved=mesh.vertices;
                            Check(live.Draw(sprite,mr,clip,ix,time-ix,false,null,false,v,face,1f/hz)&&saved.SequenceEqual(mesh.vertices),"movement on a held frame "+clip.name);
                            holds++;
                        }
                        if(c!=0){
                            for(int k=0;k<pos.Length;k++){
                                float dist=(pos[k]-prior[k]).magnitude;
                                if(float.IsNaN(dist)||float.IsInfinity(dist))throw new Exception("Invalid ground pose");
                                peak[k]=Mathf.Max(peak[k],dist);
                                if(z==0)cut[k]=Mathf.Max(cut[k],dist);
                            }
                            float contact=Mathf.Max(pos[2].y,pos[3].y);
                            if(clip.name=="Idle"||clip.name.Contains("To Idle")||clip.name.StartsWith("Turn"))
                                peak[7]=Mathf.Max(peak[7],contact);
                        }
                        if(trace){
                            detail.WriteLine(route+"\t"+tick+"\t"+clip.name+"\t"+Round(time)+"\t"+face+"\t"+actual+"\t"+String.Join("\t",pos.Select(p=>Round(p.x)+"\t"+Round(p.y)).ToArray()));
                            if(accents&&(route==0||route==2||route==5||route==8||route==13)&&(c>0||z>=len-3)&&
                               (z==0||z%3==1||z>=len-2)){
                                var view=Read();Check(Area(view)>400&&Edge(view)==0,"ground crop "+clip.name);
                                Snapshot("ground-"+route+"-"+tick.ToString("D3"));
                            }
                        }
                        var tmp=prior;prior=pos;pos=tmp;
                        oldDir=actual;tick++;steps++;
                    }
                }
                if(changes!=(pivot>=0?1:0))extra++;
                summary.WriteLine(route+"\t"+hz+"\t"+sign+"\t"+offset+"\t"+beat+"\t"+changes+"\t"+mismatch+"\t"+Round(bottom)+"\t"+Numbers607(peak)+"\t"+Numbers607(cut));
                cases++;
            }
        }}
        Note("Ground "+tag+" paths "+cases+" ticks "+steps+" holds "+holds+" wrong flip count "+extra);
        live.Draw(sprite,mr,null,-1,0);
        live.Dynamics=true;
    }
}
