// Isolated Unity replay on the actual Knight animation library. The body
// is never attached to a player controller. Read the rendered tip, not the
// procedural angle: clip changes can move the chain even with F8 off.
using System;
using System.IO;
using System.Linq;
using UnityEngine;
public sealed partial class LapplandQA600 {
    static readonly string[][] landings={
        new[]{"Fall","Land","Idle"},
        new[]{"Airborne","Land","Idle"},
        new[]{"Double Jump","Land","Idle"},
        new[]{"Fall","Land Q","Idle"},
        new[]{"Hop","Hop Land","Idle"},
        new[]{"Fall","HardLand","Idle"},
        new[]{"Fall","HardLand Quick","Idle"},
        new[]{"Fall","Land","Idle Windy"},
        new[]{"Fall","Land","Idle Rest"},
        new[]{"Fall","Land","Land To Run","Run"},
        new[]{"Fall","Land","Idle To Run Short","Run"},
        new[]{"Fall","Land","Idle","Airborne"},
        new[]{"Fall","Land","Idle"},
        new[]{"Fall","Idle"}
    };
    static readonly Vector2 tailUV=new Vector2(.001953125f,.95996094f);
    int tipSlot;
    Vector2 TailMarker(Mesh mesh,int face){
        mesh.GetUVs(0,texcoords607);
        mesh.GetVertices(positions607);
        if(tipSlot>=texcoords607.Count||(texcoords607[tipSlot]-tailUV).sqrMagnitude>1e-10f){
            tipSlot=texcoords607.FindIndex(x=>(x-tailUV).sqrMagnitude<1e-10f);
            Check(tipSlot>=0,"Missing tail marker");
        }
        Vector3 p=positions607[tipSlot];return new Vector2(p.x*face*64f,-p.y*64f);
    }
    void CheckLanding(tk2dSpriteAnimation lib){
        Set(Clip(lib,"Idle"),0,false);
        int paths=0,draws=0,holds=0;
        using(var file=new StreamWriter(Path.Combine(results,@"..\landing.tsv"))){
        for(int r=0;r<landings.Length;r++){
            var seq=landings[r].Select(x=>Clip(lib,x)).ToArray();
            foreach(int hz in new[]{30,60,120})foreach(int face in new[]{-1,1})foreach(bool on in new[]{false,true}){
                live.Dynamics=on;
                live.Draw(sprite,mr,null,-1,0f);
                int tick=0;
                for(int j=0;j<seq.Length;j++){
                    var clip=seq[j];
                    string name=clip.name;
                    bool air=j==0||name=="Airborne";
                    float start=j==0?Mathf.Max(0,clip.frames.Length-5):0f;
                    float span=clip.frames.Length-start;
                    if((r==9||r==10||r==12)&&j==1)span=2.3f;
                    if(r==11&&j==2)span=1.7f;
                    if(r==11&&j==3)span=7f;
                    int len=Mathf.CeilToInt(span*hz/clip.fps);
                    if(name=="Idle"||name=="Idle Windy")if(r!=11)len=hz*3;
                    for(int z=0;z<len;z++){
                        float at=(start+z*clip.fps/hz)%clip.frames.Length;
                        int i=(int)at;float t=at-i;
                        bool run=name=="Land To Run"||name=="Run"||name=="Idle To Run Short";
                        float speed=run?8.25f:air&&(r==1||r==2||r==9)?7f:0f;
                        var v=new Vector2(face*speed,air?(j==0?-14f:10f):0f);
                        Set(clip,i,face>0);
                        Check(live.Draw(sprite,mr,clip,i,t,air,null,false,v,face,1f/hz),"No landing layer "+name);
                        var mesh=live.LiveLayer.GetComponent<MeshFilter>().sharedMesh;
                        var p=TailMarker(mesh,live.MotionDirection);
                        var head=live.MotionHead;
                        if(z==0||z==len/2){
                            var prev=mesh.vertices;
                            Check(live.Draw(sprite,mr,clip,i,t,air,null,false,v,face,1f/hz)&&prev.SequenceEqual(mesh.vertices),"Tail moved on hold "+name);
                            holds++;
                        }
                        file.WriteLine(r+"\t"+hz+"\t"+face+"\t"+(on?1:0)+"\t"+tick+"\t"+name+"\t"+z+"\t"+Round(p.x)+"\t"+Round(p.y)+"\t"+Round(head.x)+"\t"+Round(head.y));
                        if(hz==60&&face==1&&on&&r==0&&((j==0&&z==len-1)||(j==1&&(z<6||z%5==0))||(j==2&&(z==0||z==8||z==21||z==44)))){
                            var view=Read();Check(Area(view)>400&&Edge(view)==0,"landing crop");Snapshot("touch-"+j+"-"+z);
                        }
                        draws++;tick++;
                    }
                }
                paths++;
            }
        }}
        live.Draw(sprite,mr,null,-1,0f);live.Dynamics=true;
        Note("Landing paths "+paths+" samples "+draws+" holds "+holds);
    }
    // Exercise the actual animator path and an interrupted or suspended
    // controller. Repeated sprite IDs must not confuse the two rest modes.
    void CheckLockHandoff(tk2dSpriteAnimation lib){
        var anim=rig.GetComponent<tk2dSpriteAnimator>();
        if(!anim)anim=rig.AddComponent<tk2dSpriteAnimator>();
        anim.Library=lib;
        int count=0,replay=0,hidden=0;
        var points=new Vector2[7];
        foreach(var face in new[]{-1,1})foreach(bool enhanced in new[]{true,false}){
            live.Dynamics=enhanced;
            anim.Stop();anim.PlayFrom(Clip(lib,"Exit"),0f);
            live.Present(sprite,mr,anim,false,null,false,true,false);
            foreach(var name in new[]{"Idle Hurt","Roar Lock","Idle Hurt","Idle Hurt Windy",
                "Roar To LookUp","Hurt Look Up","Hurt Look Up End","Hurt To Idle","Idle Hurt NoNeedle","Idle"}){
                var c=Clip(lib,name);
                anim.Stop();anim.PlayFrom(c,0f);
                var expect=name!="Idle Hurt NoNeedle"&&name!="Roar Lock"&&name!="Idle";
                int steps=Mathf.CeilToInt(60f*c.frames.Length/c.fps);
                if(c.wrapMode!=tk2dSpriteAnimationClip.WrapMode.Once)steps+=22;
                for(int j=0;j<steps;j++){
                    if(j!=0)anim.UpdateAnimation(1f/60f);
                    sprite.FlipX=face>0;
                    bool draw=live.Present(sprite,mr,anim,false,null,false,false,false);
                    Check(draw==expect,"control handoff "+name+" "+j);
                    if(draw){
                        var m=live.LiveLayer.GetComponent<MeshFilter>().sharedMesh;
                        ReadGround(m,live.MotionDirection,points);
                        Check((points[0]-points[4]).magnitude>100f&&(points[1]-points[5]).magnitude>100f,"held blade "+name);
                        if(j%12==0){
                            var saved=m.vertices;
                            Check(live.Present(sprite,mr,anim,false,null,false,false,false)&&saved.SequenceEqual(m.vertices),"hold drift "+name);
                            mr.enabled=false;
                            Check(!live.Present(sprite,mr,anim,false,null,false,false,false)&&!live.LiveLayer.enabled,"hidden hero");
                            mr.enabled=true;hidden++;
                            Check(live.Present(sprite,mr,anim,false,null,false,false,false),"held restore");replay++;
                        }
                    }else Check(!mr.forceRenderingOff,"native not restored "+name);
                    count++;
                }
            }
        }
        anim.Stop();live.Draw(sprite,mr,null,-1,0f);live.Dynamics=true;
        Note("Lock handoff "+count+" held "+replay+" hidden "+hidden);
    }
    static readonly string[] stanceClips={
        "Idle","Idle Windy","Idle Rest","Roar Lock","Roar To LookUp","Idle Hurt","Idle Hurt Windy","Hurt To Idle",
        "Hurt Look Up","Hurt Look Down","Hurt Look Up End","Hurt Look Down End",
        "Hurt Look Up Windy","Hurt Look Down Windy","Hurt Look Up Windy End","Hurt Look Down Windy End",
        "Idle Hurt NoNeedle","Wound","Stun"
    };
    void CheckStance(tk2dSpriteAnimation lib){
        int total=0;
        var pos=new Vector2[7];
        using(var file=new StreamWriter(Path.Combine(results,@"..\stance.tsv"))){
        foreach(bool on in new[]{true,false})foreach(int face in new[]{1,-1}){
            live.Dynamics=on;live.Draw(sprite,mr,null,-1,0f);
            foreach(string name in stanceClips){
                var clip=Clip(lib,name);
                for(int i=0;i<clip.frames.Length;i++)foreach(float t in new[]{0f,.5f}){
                    Set(clip,i,face>0);
                    string original=sprite.CurrentSprite.name;
                    bool drawn=live.Draw(sprite,mr,clip,i,t,false,null,false,Vector2.zero,face,1f/60f);
                    Check(sprite.CurrentSprite.name==original&&mr.forceRenderingOff==drawn,"source changed "+name);
                    float a=-1f,b=-1f;
                    if(drawn){
                        var m=live.LiveLayer.GetComponent<MeshFilter>().sharedMesh;
                        ReadGround(m,live.MotionDirection,pos);
                        a=(pos[0]-pos[4]).magnitude;b=(pos[1]-pos[5]).magnitude;
                        if(t==0f){
                            var old=m.vertices;
                            Check(live.Draw(sprite,mr,clip,i,t,false,null,false,Vector2.zero,face,1f/60f)&&old.SequenceEqual(m.vertices),"stance hold "+name);
                        }
                    }
                    int area=-1;
                    if(t==0&&on){
                        var view=Read();area=Area(view);
                        Check(area>400&&Edge(view)==0,"stance crop "+name);
                        if(face==1)Snapshot("stance-"+name.Replace(' ','-')+"-"+i);
                    }
                    file.WriteLine(name+"\t"+i+"\t"+t+"\t"+face+"\t"+(on?1:0)+"\t"+(drawn?1:0)+"\t"+Round(a)+"\t"+Round(b)+"\t"+area+"\t"+original);
                    total++;
                }
            }
        }}
        live.Draw(sprite,mr,null,-1,0f);live.Dynamics=true;
        Note("Stances "+total);
    }
}
