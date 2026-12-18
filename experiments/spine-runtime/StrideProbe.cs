// Moving reversals have a different failure mode from stationary pivots.
// Sample the rendered foot markers in facing space, retaining speed and dt
// to reconstruct support displacement without moving the real player.
using System;
using System.IO;
using System.Linq;
using UnityEngine;
public sealed partial class LapplandQA600 {
    // Direction and optional frame limit are explicit per leg of each route.
    static readonly string[][] stepRoutes={
        new[]{"+Idle","-Turn","-Idle To Run Short","-Run"},
        new[]{"+Run","-Turn","-Idle To Run Short","-Run"},
        new[]{"+Walk","-TurnWalk","-Walk"},
        new[]{"+Run Q","-Turn Quick","-Idle To Run","-Run Q"},
        new[]{"+Idle","+Idle To Run","+Run"},
        new[]{"+Idle","+Idle To Run Short","+Run"},
        new[]{"+Idle","+Walk"},
        new[]{"+Run","-Run"},
        new[]{"+Run","+Run To Idle:1","-Turn:1","-Idle To Run Short","-Run"},
        new[]{"+Idle","-Turn:2","+Turn:2","-Turn Quick","-Idle To Run Short"},
        new[]{"+Idle","-TurnToIdle","-Idle"},
        new[]{"+Idle","-Turn","-Idle"},
        new[]{"+Idle","-Turn","-Idle To Run Short","-Run"},
        new[]{"+Walk Q","-TurnWalk","-Walk Q"},
        new[]{"+Sprint","-Turn","-Idle To Run Short","-Run"},
        new[]{"+Idle","-Turn Quick","-Run"},
        new[]{"+Run","-TurnToIdle","-Run"},
        new[]{"+Run","-Turn:2","-Run To Idle:1","+Turn:1","+Idle To Run"}
    };
    static float EntrySpeed(int path,int part,string name,int frame,int hz){
        if(name=="Idle"||name.Contains("To Idle")||path==10||path==11)return 0f;
        if(path==12&&part==1&&frame<hz/15)return 0f;
        if(name=="Sprint")return 15f;
        if(path==13)return 7f;
        if(path==3)return 11.5f;
        if(name.StartsWith("Walk")||name=="TurnWalk")return 5f;
        return 8.25f;
    }
    void VerifyStride(tk2dSpriteAnimation lib){
        int runs=0,ticks=0,holds=0;
        var pos=new Vector2[7];
        Set(Clip(lib,"Idle"),0,false);
        using(var file=new StreamWriter(Path.Combine(results,@"..\entry.tsv"))){
        for(int route=0;route<stepRoutes.Length;route++){
            var path=stepRoutes[route];
            var clips=path.Select(s=>Clip(lib,s.Substring(1).Split(':')[0])).ToArray();
            foreach(bool enhanced in new[]{true,false})foreach(int hz in new[]{30,60,120})foreach(int sign in new[]{1,-1})
            foreach(int beat in clips[0].name=="Idle"?new[]{0}:new[]{0,2,4,6,8}){
                live.Dynamics=enhanced;
                live.Draw(sprite,mr,null,-1,0);
                for(int c=0;c<path.Length;c++){
                    var clip=clips[c];
                    float span=clip.frames.Length;
                    if(path[c].Contains(":"))span=Number(path[c].Split(':')[1]);
                    if(c==0)span=clip.name=="Idle"?1f:beat+3.25f;
                    int len=Math.Max(1,Mathf.CeilToInt(span*hz/clip.fps));
                    if(c==path.Length-1)len=Math.Min(len,hz/3);
                    int face=sign*(path[c][0]=='-'?-1:1);
                    for(int z=0;z<len;z++){
                        float at=Mathf.Min(span-.0001f,z*clip.fps/hz)%clip.frames.Length;
                        int ix=(int)at;
                        float speed=EntrySpeed(route,c,clip.name,z,hz);
                        var velocity=new Vector2(face*speed,0f);
                        Set(clip,ix,face>0);
                        Check(live.Draw(sprite,mr,clip,ix,at-ix,false,null,false,velocity,face,1f/hz),"Cannot draw "+clip.name);
                        var mesh=live.LiveLayer.GetComponent<MeshFilter>().sharedMesh;
                        int actual=live.MotionDirection;
                        Check(actual==face,"Unexpected turn "+route+" "+clip.name);
                        ReadGround(mesh,actual,pos);
                        if(c!=0&&(z==0||z==len/2)){
                            var saved=mesh.vertices;
                            Check(live.Draw(sprite,mr,clip,ix,at-ix,false,null,false,velocity,face,1f/hz)&&saved.SequenceEqual(mesh.vertices),"Gait advanced on hold "+clip.name);
                            holds++;
                        }
                        if(c!=0||z==len-1){
                            file.Write(route+"\t"+(enhanced?1:0)+"\t"+hz+"\t"+sign+"\t"+beat+"\t"+c+"\t"+clip.name+"\t"+z+"\t"+face+"\t"+Round(speed));
                            for(int k=0;k<pos.Length;k++)file.Write("\t"+Round(pos[k].x)+"\t"+Round(pos[k].y));
                            file.WriteLine();
                        }
                        if(enhanced&&hz==60&&sign==1&&beat==0&&(route==0||route==2||route==4||route==14)&&c==1&&(z<=6||z==10||z==15)){
                            var view=Read();Check(Area(view)>400&&Edge(view)==0,"entry crop "+clip.name);
                            Snapshot("entry-"+route+"-"+z.ToString("D2"));
                        }
                        ticks++;
                    }
                }
                runs++;
            }
        }}
        live.Draw(sprite,mr,null,-1,0);
        live.Dynamics=true;
        Note("Stride paths "+runs+" ticks "+ticks+" holds "+holds);
    }
}
