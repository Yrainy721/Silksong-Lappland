// Render the original tk2d clips in the isolated title test, never create
// a player controller or press keys. Each path is an input timing hypothesis.
using System;
using System.IO;
using System.Linq;
using UnityEngine;
public sealed partial class LapplandQA600 {
    static string Vec(Vector3 v){return Round(v.x)+","+Round(v.y)+","+Round(v.z);}
    void Inventory(){
        var libs=Resources.FindObjectsOfTypeAll<tk2dSpriteAnimation>();
        string mode=Registered?"control":"native";
        int count=0;
        using(var o=new StreamWriter(Path.Combine(results,@"..\index-"+mode+".tsv"))){
            foreach(var lib in libs)if(lib&&lib.clips!=null){
                foreach(var c in lib.clips)if(c!=null&&c.frames!=null&&!String.IsNullOrEmpty(c.name)){
                    for(int i=0;i<c.frames.Length;i++){
                        var f=c.frames[i];
                        if(f==null||!f.spriteCollection)continue;
                        var src=f.spriteCollection;
                        if(src.spriteDefinitions==null||f.spriteId<0||f.spriteId>=src.spriteDefinitions.Length)continue;
                        var d=src.spriteDefinitions[f.spriteId];
                        if(d==null||String.IsNullOrEmpty(d.name))continue;
                        bool baked=d.name.EndsWith("#"+c.name,StringComparison.OrdinalIgnoreCase);
                        if(!baked&&lib.name!="Knight"&&lib.name!="Hornet Cloakless Anim"&&lib.name!="HUD Anim")continue;
                        if(d.positions==null||d.positions.Length<4||d.uvs==null||d.uvs.Length<4||!d.material||!d.material.mainTexture||d.indices==null||d.boundsData==null)continue;
                        var tex=d.material.mainTexture;
                        o.WriteLine(lib.name+"\t"+c.name+"\t"+i+"\t"+src.name+"\t"+src.spriteCollectionName+"\t"+d.name+"\t"+
                            tex.width+"\t"+tex.height+"\t"+d.material.shader.name+"\t"+tex.filterMode+"\t"+Vec(d.texelSize)+"\t"+
                            String.Join("|",d.positions.Select(a=>Vec(a)).ToArray())+"\t"+String.Join("|",d.uvs.Select(a=>Vec(a)).ToArray())+"\t"+
                            String.Join(",",d.indices.Select(a=>a.ToString()).ToArray())+"\t"+String.Join("|",d.boundsData.Select(a=>Vec(a)).ToArray())+
                            "\t"+src.premultipliedAlpha+"\t"+d.material.name);
                        count++;
                    }
                }
            }
        }
        Note("Inventory "+mode+" "+count);
    }
    void VerifyExtended(tk2dSpriteAnimation knight,tk2dSpriteAnimation bare){
        string[] names=File.ReadAllLines(Path.Combine(results,@"..\extended.tsv"));
        int count=0,missed=0,edge=0,empty=0;float low=1f;string worst="";
        string tag=Registered?"reference":"native";
        using(var output=new StreamWriter(Path.Combine(results,@"..\extended-"+tag+".tsv"))){
          foreach(string line in names){
            var d=line.Split('\t');var lib=d[0]=="Knight"?knight:bare;
            var c=Clip(lib,d[1]);Check(c!=null&&c.frames.Length==int.Parse(d[2]),"library "+d[0]+" "+d[1]);
            for(int i=0;i<c.frames.Length;i++)for(int side=0;side<2;side++){
                live.Draw(sprite,mr,null,-1,0);
                Set(c,i,side!=0);
                var reference=Registered?Read():null;
                string key=d[0]+"\t"+d[1]+"\t"+i+"\t"+side;
                if(!live.Draw(sprite,mr,c,i,0)){
                    if(missed++<14)Note("New track miss "+key+" "+sprite.CurrentSprite.name);continue;
                }
                var orig=Read();
                Check(live.Draw(sprite,mr,c,i,.5f),"extended midpoint "+key);
                var mid=Read();
                int a=Area(orig),b=Area(mid);
                if(Edge(orig)>0||Edge(mid)>0){if(edge++<10)Note("Extra extent "+key);}
                if(a<200||b<200)empty++;
                float iou=1f;
                if(Registered){
                    var parts=Stats(reference,orig,mid).Split('\t');
                    int overlap=int.Parse(parts[2]);iou=(float)overlap/(int.Parse(parts[0])+a-overlap);
                    if(iou<low){low=iou;worst=key;}
                }
                output.WriteLine(key+"\t"+a+"\t"+b+"\t"+Round(iou));count++;
            }
          }
        }
        Note("Extended tracks "+names.Length+" frames "+count+" missing "+missed+" cropped "+edge+" invisible "+empty+" lowest "+Round(low)+" "+worst);
        Check(missed==0&&edge==0&&empty==0&&count>1000&&low>.91f,"extra poses");
        live.Draw(sprite,mr,null,-1,0);
    }
    static bool Up(string name){
        return name=="Airborne"||name=="Fall"||name=="Double Jump"||name=="Sprint Air"||name=="Sprint Air Loop"||name=="Slash";
    }
    int sequenceFrames,sequenceCuts,sequenceFrozen;
    void VerifySequences(tk2dSpriteAnimation lib){
        // Values in steps: clip name, starting slot, span measured in
        // original animation frames, initial/final y speed, |x velocity|.
        var hunter=FakeGroup("Default");
        string label=Registered?"reference":"native";
        using(var output=new StreamWriter(Path.Combine(results,@"..\motion-"+label+".tsv"))){
          foreach(int fps in new[]{30,60,120})foreach(int side in new[]{1,-1}){
            for(int path=0;path<10;path++){
                string[] seq;
                switch(path){
                 case 0:seq=new[]{"Sprint;0;8;0;0;18","Skid End 1;0;4;0;0;8","Skid End 2;0;1;0;0;2","Sprint Skid To Run;0;2;0;0;6","Run;0;6;0;0;9"};break;
                 case 1:seq=new[]{"Sprint;0;7.6;0;0;18","Sprint Turn;0;6;0;0;11","Sprint;0;8;0;0;17","Sprint To Run;0;3;0;0;10","Run;0;5;0;0;9"};break;
                 case 2:seq=new[]{"Sprint;2;5;0;0;18","Skid End 1;0;3;0;0;11","Dash To Idle;0;0.38;0;0;0","Dash To Run;0;5;0;0;7","Run;0;6;0;0;9"};break;
                 case 3:seq=new[]{"Sprint;1;6;0;0;18","Skid End 1;0;4;0;0;10","Skid End 2;0;1;0;0;0","Dash To Idle;0;0.66;0;0;0","Turn Quick;0;2;0;0;2","Idle To Run Short;0;5;0;0;8","Run;0;5;0;0;9"};break;
                 case 4:seq=new[]{"Sprint;1;6;0;0;18","Skid End 1;0;4;0;0;10","Skid End 2;0;1;0;0;0","Dash To Idle;0;6;0;0;0","Idle;0;3;0;0;0"};break;
                 case 5:seq=new[]{"Idle;0;2;0;0;0","Airborne;0;15;16;-17;6","Airborne;12;3;-17;-18;7","Fall;4;3;-18;-18;6","Land;0;7;0;0;0","Idle;0;4;0;0;0"};break;
                 case 6:seq=new[]{"Run;0;6;0;0;9","Airborne;0;6;16;2;9","Double Jump;0;15;16;-10;9","Airborne;7;8;-10;-17;7","Land To Run;0;6;0;0;9","Run;0;6;0;0;9"};break;
                 case 7:seq=new[]{"Sprint Air;0;4;12;3;17","Sprint Air Loop;0;3;3;-1;17","Airborne;7;8;-1;-16;10","Land;0;5;0;0;2","Idle;0;3;0;0;0"};break;
                 case 8:seq=new[]{"Airborne;0;6;17;4;6","Slash;0;4;4;-4;6","Airborne;9;6;-4;-17;8","Land;0;6;0;0;0"};break;
                 default:seq=new[]{"Idle;0;2;0;0;0","Dash;0;3;0;0;20","Dash To Idle;0;6;0;0;0","Idle;0;3;0;0;0"};break;
                }
                int pivot=path==1?1:path==3?4:3;
                for(int offset=path<4?-1:0;offset<=(path<4?1:0);offset++){
                    live.Draw(sprite,mr,null,-1,0);
                    int ix=0,flips=0,lastDir=0;
                    for(int j=0;j<seq.Length;j++){
                        var d=seq[j].Split(';');string n=d[0];
                        var c=Clip(lib,n);float begin=Number(d[1]),span=Mathf.Min(c.frames.Length-begin,Number(d[2]));
                        int size=Math.Max(1,Mathf.CeilToInt(span*fps/c.fps));
                        for(int q=0;q<size;q++){
                            float raw=begin+Mathf.Min(span-.0001f,q*c.fps/fps);
                            int k=(int)raw;
                            float t=raw-k;
                            bool change=path<4&&(j>pivot||(j==pivot&&q>=offset)||(j==pivot-1&&offset<0&&q>=size-1));
                            int dir=side*(change?-1:1);
                            var v=new Vector2(dir*Number(d[5]),Mathf.Lerp(Number(d[3]),Number(d[4]),q/(float)size));
                            Set(c,k,dir>0);
                            var group=n=="Slash"?hunter:null;
                            Check(live.Draw(sprite,mr,c,k,t,Up(n),group,false,v,dir,1f/fps),"sequence "+path+" "+n+" "+k);
                            var h=live.MotionHead;float tail=live.MotionTail;
                            int actual=live.MotionDirection;
                            if(actual!=lastDir&&lastDir!=0)flips++;
                            lastDir=actual;
                            if(q==0||q==size-1){
                                var verts=live.LiveLayer.GetComponent<MeshFilter>().sharedMesh.vertices;
                                Check(live.Draw(sprite,mr,c,k,t,Up(n),group,false,v,dir,1f/fps),"frozen");
                                var same=live.LiveLayer.GetComponent<MeshFilter>().sharedMesh.vertices;
                                Check(verts.SequenceEqual(same)&&h==live.MotionHead&&tail==live.MotionTail,"unstable hold "+n);
                                sequenceFrozen++;
                            }
                            int area=0;
                            if(fps==60&&side==1&&offset==0){
                               var view=Read();area=Area(view);
                               Check(area>400&&Edge(view)==0,"motion image "+path+" "+n+" "+k);
                               if(ix%3==0||q==0||q==size-1)Snapshot("act-"+path+"-"+ix.ToString("D3"));
                            }
                            output.WriteLine(path+"\t"+fps+"\t"+side+"\t"+offset+"\t"+ix+"\t"+n+"\t"+k+"\t"+Round(t)+"\t"+dir+"\t"+actual+"\t"+Round(h.x)+"\t"+Round(h.y)+"\t"+Round(tail)+"\t"+area);
                            ix++;sequenceFrames++;
                        }
                    }
                    sequenceCuts++;
                    Check(path>=4||flips==1,"turn changed "+flips+" times, path "+path+" offset "+offset);
                }
            }
          }
        }
        Note("Sequences "+sequenceCuts+" ticks "+sequenceFrames+" frozen "+sequenceFrozen+" reversal and ordinary air OK");
        Destroy(hunter.ActiveRoot);live.Draw(sprite,mr,null,-1,0);
    }
}
