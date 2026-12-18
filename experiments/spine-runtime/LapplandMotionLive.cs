using System;
using System.IO;
using System.Collections.Generic;
using System.Reflection;
using BepInEx;
using UnityEngine;
using UnityEngine.InputSystem;
using Lappland.Live;

[BepInPlugin("local.lappland.motionlive","Lappland Motion Live","0.6.10")]
[BepInDependency("Stitchwork")]
[DefaultExecutionOrder(31580)]
public sealed partial class LapplandMotionLive : BaseUnityPlugin {
    SkeletonBank bank;
    ScenePages scenes;
    public int PageBindings {get{return scenes==null?0:scenes.Count;}}
    public void SetPageBindings(bool apply){
        if(scenes==null)return;
        if(apply)scenes.Apply();else scenes.Restore();
    }
    bool SheetActive(){
        if(!isActiveAndEnabled||paths==null)return false;
        var active=paths();int matches=0;
        if(active!=null)for(int i=0;i<active.Count;i++){
            string s=active[i];
            if(String.IsNullOrEmpty(s))continue;
            string slug=s.TrimEnd('/','\\').Replace('\\','/');
            if(slug.EndsWith("/Lappland_ElegantOmen/Stitchwork",StringComparison.OrdinalIgnoreCase))return false;
            if(slug.EndsWith("/Lappland_Default/Stitchwork",StringComparison.OrdinalIgnoreCase))matches++;
        }
        return matches==1;
    }
    readonly AttackSelector attacks=new AttackSelector();
    ReachScale lastReach;
    int seenCrests;
    Func<IReadOnlyList<string>> paths;
    IReadOnlyList<string> previous;
    bool eligible,failed,muted,shown,announced;
    Rigidbody2D body;
    int motionVersion=-1;
    bool dynamics=true;
    MotionBadge badge;
    bool badgeError;
    void DropBadge(){
        if(badge!=null)badge.Dispose();
        badge=null;
    }
    public void ToggleDynamics(){
        Dynamics=!Dynamics;
        Logger.LogInfo(Dynamics?"Motion accents enabled":"Motion accents disabled, rig still active");
        UpdateBadge(true);
    }
    void UpdateBadge(bool changed){
        if(badgeError)return;
        try{
            bool onScreen=false;
            if(Ready&&!muted&&announced&&hero&&hero.isActiveAndEnabled&&hero.cState!=null&&
               !hero.cState.dead&&!hero.cState.transitioning&&!hero.cState.hazardDeath&&
               !hero.cState.hazardRespawning&&!hero.controlReqlinquished&&!across){
                var cameras=GameCameras.SilentInstance;
                onScreen=cameras&&cameras.IsHudVisible&&!cameras.IsInCinematic;
            }
            if(badge==null||!badge.Alive){
                if(!changed&&!onScreen)return;
                DropBadge();
                badge=new MotionBadge();
                badge.Create();
            }
            if(changed)badge.Notify(dynamics,true);
            else badge.Tick(dynamics,onScreen);
        }catch(Exception error){
            badgeError=true;DropBadge();
            Logger.LogWarning("F8 status unavailable. "+error);
        }
    }
    public bool Dynamics {
        get{return dynamics;}
        set{dynamics=value;}
    }
    public Vector2 MotionHead {get{return Ready?new Vector2(bank.motion.CenterX,bank.motion.CenterY):Vector2.zero;}}
    public float MotionTail {get{return Ready?bank.motion.Trail:0;}}
    public int MotionDirection {get{return Ready?bank.motion.Direction:0;}}
    int main;
    Mesh geometry;
    MeshRenderer layer,hidden;
    MaterialPropertyBlock properties;
    tk2dSprite heroSprite;
    HeroController hero;
    MeshRenderer heroMesh;
    Slot last;
    int phase=-2,channel=-1;
    static readonly string[] Crests={"","Hunter","Wanderer","Beast","Shaman","Beast (rage)","Architect","Witch","Seafarer","","","","Reaper"};
    Segment uploaded;
    Vector3 lastScale;
    Color32 lastTint;
    float lastTime=-1;
    public static LapplandMotionLive Instance {get;private set;}
    public MeshRenderer LiveLayer {get{return layer;}}
    public int ReturnPhase {get{return phase;}}
    public bool Ready {get{return bank!=null&&bank.atlas&&eligible&&!failed;}}
    public bool LiveEnabled {
        get{return !muted;}
        set{
            if(value==!muted)return;
            muted=!value;
            if(muted)Hide();

        }
    }
    void Awake(){
        Instance=this;
        try{
            main=Shader.PropertyToID("_MainTex");
            properties=new MaterialPropertyBlock();
            var t=Type.GetType("Stitchwork.Packs.PackManager, Stitchwork",true);
            paths=(Func<IReadOnlyList<string>>)Delegate.CreateDelegate(typeof(Func<IReadOnlyList<string>>),
                t.GetProperty("ActivePackPaths",BindingFlags.Public|BindingFlags.Static).GetGetMethod());
            string pagePath=Path.Combine(Path.GetDirectoryName(Info.Location),"LapplandPages.lpa");
            if(File.Exists(pagePath)){
                scenes=new ScenePages(pagePath,SheetActive,s=>Logger.LogInfo(s),s=>Logger.LogError(s));
            }
            Logger.LogInfo("Default rig / eight crests. F8 toggles motion accents.");
        }catch(Exception e){Fail(e);}
    }
    void Select(){
        var active=paths();
        if(object.ReferenceEquals(previous,active))return;
        previous=active;
        Hide();
        string root=null;
        eligible=false;
        if(active!=null)for(int i=0;i<active.Count;i++){
            if(String.IsNullOrEmpty(active[i]))continue;
            string p=active[i].TrimEnd('/','\\');
            if(!String.Equals(Path.GetFileName(p),"Stitchwork",StringComparison.OrdinalIgnoreCase))continue;
            string slug=Path.GetFileName(Path.GetDirectoryName(p));
            if(slug=="Lappland_ElegantOmen"){root=null;eligible=false;break;}
            if(slug!="Lappland_Default")continue;
            if(root!=null){root=null;eligible=false;break;}
            root=p;eligible=slug=="Lappland_Default";
        }
        if(!eligible){if(scenes!=null)scenes.Restore();ReleaseRig();return;}
        if(!failed&&bank==null){
            bank=new SkeletonBank();
            var timer=System.Diagnostics.Stopwatch.StartNew();
            bank.Read(Path.Combine(Path.GetDirectoryName(Info.Location),"LapplandDefault.lsr"));
            IndexGate(bank.clips,false);IndexGate(bank.cloakless,true);
            Logger.LogInfo("Rig stream "+timer.ElapsedMilliseconds+" ms");
            Logger.LogInfo("Motion bank ready: "+bank.clips.Count+" Knight + "+bank.cloakless.Count+" cloakless + "+bank.hunter.Count+" Hunter + "+bank.wanderer.Count+" Wanderer + "+bank.ExtraCount+" Beast/Shaman + "+bank.WeaponCount+" Architect/Witch/Seafarer + "+bank.ReaperCount+" Reaper / "+bank.frameCount+" frames / "+(bank.bones.Length-1)+" bones");
        }
    }
    void Hide(){
        if(bank!=null&&bank.motion!=null)bank.motion.Reset();
        motionVersion=-1;
        if(layer)layer.enabled=false;
        if(shown&&hidden)hidden.forceRenderingOff=false;
        shown=false;hidden=null;last=null;phase=-2;channel=-1;
    }
    void ReleaseRig(){
        Hide();
        if(layer)Destroy(layer.gameObject);
        if(geometry)Destroy(geometry);
        if(bank!=null&&bank.atlas)Destroy(bank.atlas);
        layer=null;geometry=null;bank=null;uploaded=null;announced=false;
        DropBadge();
        gate.Clear();gateBare.Clear();across=false;crossingActor=null;
        hero=null;body=null;heroSprite=null;heroMesh=null;attacks.Clear();seenCrests=0;
    }
    void Fail(Exception error){
        failed=true;
        ReleaseRig();
        Logger.LogError("Cannot draw the live rig. "+error);
    }
    void Release(){
        ReleaseRig();
        previous=null;eligible=false;
    }
    void OnDisable(){if(scenes!=null)scenes.Restore();Release();}
    void OnDestroy(){if(scenes!=null){scenes.Dispose();scenes=null;}Release();if(Instance==this)Instance=null;}
    bool Fallback(){Hide();return false;}

    void Attach(tk2dSprite sprite){
        if(layer&&layer.transform.parent==sprite.transform)return;
        Hide();
        if(layer)Destroy(layer.gameObject);
        if(!geometry){
            geometry=new Mesh();
            geometry.name="Lappland skeletal pose";geometry.MarkDynamic();
            geometry.hideFlags=HideFlags.HideAndDontSave;
        }
        var obj=new GameObject("Lappland live rig");
        obj.hideFlags=HideFlags.HideAndDontSave;
        obj.transform.SetParent(sprite.transform,false);
        obj.layer=sprite.gameObject.layer;
        var filter=obj.AddComponent<MeshFilter>();
        filter.sharedMesh=geometry;
        layer=obj.AddComponent<MeshRenderer>();
        layer.enabled=false;
        layer.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
        layer.receiveShadows=false;
        uploaded=null;
    }
    static bool Sprint(string clip) {
        return clip=="Sprint Air"||clip=="Sprint Air Loop"||clip=="Sprint Air Short"||
            clip=="Air Dash"||clip=="Shuttlecock";
    }
    void Paint(Slot cell,Segment next,float t,Vector3 scale,Color32 tint,ReachScale reach,MotionDynamics motion) {
        int version=motion==null?0:motion.Version;
        bool reset=uploaded!=next;
        bool change=lastScale!=scale;
        int n=next.uv.Length;
        if(reset||version!=motionVersion||t!=lastTime||change||!reach.Same(lastReach)){
            next.Skin(t,bank.parents,bank.bones,bank.positions,scale.x,scale.y,motion);
            if(next.reaper!=null)next.reaper.Apply(bank.positions,t,scale.x,scale.y,cell.guide.Goal(cell,t,reach));
            if(next.blade!=null)next.blade.Apply(bank.positions,t,scale.x,scale.y,reach);
            if(next.spin!=null)next.spin.Apply(bank.positions,t,scale.x,scale.y,reach,bank.bones[0]);
            if(motion!=null)motion.RememberTips(next,bank.positions,scale.x,scale.y);
            if(reset)geometry.Clear(false);
            geometry.SetVertices(bank.positions,0,n);
            if(reset){
                geometry.SetUVs(0,next.uv);
                geometry.SetNormals(bank.normals,0,n);
            }
            if(reset||change)geometry.SetTriangles(scale.x*scale.y<0f?next.flipped:next.indices,0,false);
            geometry.bounds=new Bounds(Vector3.zero,new Vector3(16f,16f,1f));
        }
        Tint(next,tint,reset);
        motionVersion=version;lastReach=reach;lastScale=scale;lastTime=t;uploaded=next;
    }
    void Tint(Segment next,Color32 tint,bool reset){
        int n=next.ink.Length;
        if(reset||tint.r!=lastTint.r||tint.g!=lastTint.g||tint.b!=lastTint.b||tint.a!=lastTint.a){
            for(int i=0;i<n;i++){
                Color32 c=next.ink[i];
                bank.colors[i]=new Color32((byte)(tint.r*c.r/255),(byte)(tint.g*c.g/255),
                    (byte)(tint.b*c.b/255),(byte)(tint.a*c.a/255));
            }
            geometry.SetColors(bank.colors,0,n);
        }
        lastTint=tint;
    }
    // Also used by the isolated title-scene tests. No gameplay writes.
    public bool Draw(tk2dSprite sprite,MeshRenderer mesh,tk2dSpriteAnimationClip clip,int i,float t,bool airborne=false,HeroController.ConfigGroup equipped=null,bool rage=false,Vector2? velocity=null,float facing=1f,float delta=0f) {
        if(!Ready||muted||!sprite||!mesh||!mesh.enabled||!mesh.gameObject.activeInHierarchy||
           (!shown&&mesh.forceRenderingOff)||clip==null||clip.name==null||clip.frames==null||
           i<0||i>=clip.frames.Length||!(t>=0&&t<=1))return Fallback();
        Slot[] track;
        int crest=0;
        var f=clip.frames[i];var def=sprite.CurrentSprite;
        if(f==null||def==null||sprite.spriteId!=f.spriteId||sprite.Collection!=f.spriteCollection)return Fallback();
        // Stitchwork can replace the collection with a synthetic single-cell
        // one. Its display name is not stable. The actual collection object,
        // slot, ID, frame count and exported address must all agree.
        bool bare=bank.cloakless.TryGetValue(clip.name,out track)&&track.Length==clip.frames.Length&&
            track[i].Matches(def.name);
        if(!bare&&!bank.clips.TryGetValue(clip.name,out track)){
            int rest;
            if(velocity.HasValue&&ArmedRest.Resolve(bank.clips,clip.name,clip.frames.Length,i,
                f.spriteCollection.spriteCollectionName,def.name,out track,out rest)){
                return DrawCell(sprite,mesh,clip.name,track,false,track[rest],i,0,t,airborne,velocity,facing,delta);
            }
            crest=attacks.Identify(equipped,rage);
            if(crest==0||!bank.Find(attacks.TrackGroup(clip.name),clip.name,out track))return Fallback();
        }
        if(track.Length!=clip.frames.Length)return Fallback();
        var cell=track[i];
        if(cell.anonymous>=0){
            // Five blank definitions in the seven-slot Witch retaliation.
            // Never intercept an unrelated unnamed sprite, even by ID.
            if(crest!=7||clip.name!="Revenge Slash"||f.spriteId!=cell.anonymous||
               !String.IsNullOrEmpty(def.name)||sprite.Collection.spriteCollectionName!="Hornet CrestWeapon Whip Cln")
                return Fallback();
        }else if(!cell.Matches(def.name))return Fallback();
        return DrawCell(sprite,mesh,clip.name,track,bare,cell,i,crest,t,airborne,velocity,facing,delta);
    }
    bool DrawCell(tk2dSprite sprite,MeshRenderer mesh,string name,Slot[] track,bool bare,Slot cell,int i,int crest,
                  float t,bool airborne,Vector2? velocity,float facing,float delta){
        var mat=mesh.sharedMaterial;
        if(!mat||!mat.HasProperty(main))return Fallback();
        if(shown&&hidden!=mesh)Hide();
        Attach(sprite);
        if(last!=cell){
            // Only a held Air may enter the landing variants. Interrupted
            // casts and ground startups must not inherit a stale hand pose.
            if(crest==4&&name=="BindCharge Air"){
                channel=i==3?2:(i>=4&&i<7?i-4:-1);
            }else if(crest!=4||name!="BindCharge Ground Land"||i>=3)channel=-1;
            if(crest!=0)phase=-2;
            else if(Sprint(name))phase=-1;
            else if(phase>=-1&&phase<2&&cell.variants[phase+2]!=null)phase++;
            else phase=-2;
            last=cell;
        }
        int variant=channel>=0&&cell.variants[channel+1]!=null?channel+1:phase<0?0:phase+1;
        Segment seg=airborne&&cell.variants[4]!=null?cell.variants[4]:cell.variants[variant];
        var reach=cell.route==Strike.None?new ReachScale():attacks.Measure(cell,hero&&heroSprite==sprite);
        Vector3 scale=paintedScale=sprite.scale;
        MotionDynamics motion=null;
        if(velocity.HasValue){
            motion=bank.motion;
            motion.Accents=dynamics;
            motion.AttackRoute=cell.route;
            motion.AirStrike=airborne&&cell.variants[4]!=null;
            float keyTime=t;
            seg=motion.Travel(bare?bank.cloakless:bank.clips,name,i,track.Length,crest,seg,ref t);
            scale.x*=motion.Step(name,i,keyTime,crest,phase,velocity.Value,facing,seg.orientation,delta);
            seg=motion.MovingTurn(seg,ref t);
        }
        Paint(cell,seg,t,scale,sprite.VertexColor,reach,motion);
        if(crest!=0&&(seenCrests&(1<<crest))==0){
            seenCrests|=1<<crest;
            Logger.LogInfo("Attack rig active: "+Crests[crest]+" / "+name+" / "+cell.route);
        }
        return BindLayer(mesh,mat,bank.atlas);
    }
    bool BindLayer(MeshRenderer mesh,Material mat,Texture texture){
        layer.gameObject.layer=mesh.gameObject.layer;
        if(layer.sharedMaterial!=mat)layer.sharedMaterial=mat;
        layer.sortingLayerID=mesh.sortingLayerID;
        layer.sortingOrder=mesh.sortingOrder;
        // Honor the current damage flash, desaturation and fades. Never write
        // to the source property block or replace its texture reference.
        mesh.GetPropertyBlock(properties);
        properties.SetTexture(main,texture);
        layer.SetPropertyBlock(properties);
        hidden=mesh;shown=true;
        mesh.forceRenderingOff=true;
        layer.enabled=true;
        return true;
    }
    static int ClockIndex(tk2dSpriteAnimationClip clip,int tick){
        int n=clip.frames.Length;
        if(clip.wrapMode==tk2dSpriteAnimationClip.WrapMode.Loop)return tick%n;
        if(clip.wrapMode==tk2dSpriteAnimationClip.WrapMode.LoopSection&&tick>=n&&clip.loopStart>=0&&clip.loopStart<n)
            return clip.loopStart+(tick-clip.loopStart)%(n-clip.loopStart);
        return tick;
    }
    public bool Follow(tk2dSprite sprite,MeshRenderer mesh,tk2dSpriteAnimator animator,bool airborne=false,HeroController.ConfigGroup equipped=null,bool rage=false){
        if(!animator||animator.CurrentClip==null)return Fallback();
        var clip=animator.CurrentClip;
        if(clip.frames==null||clip.frames.Length==0)return Fallback();
        float fps=animator.ClipFps>0f?animator.ClipFps:clip.fps;
        float raw=animator.ClipTimeSeconds*fps;
        if(!(raw>=0f)||float.IsInfinity(raw))return Fallback();
        bool drive=hero&&heroSprite==sprite;
        Vector2? speed=drive?(Vector2?)(body?body.linearVelocity:Vector2.zero):null;
        float face=drive?Facing(sprite):1f;
        int i=animator.CurrentFrame;
        if(i==clip.frames.Length&&clip.wrapMode==tk2dSpriteAnimationClip.WrapMode.Once)
            return Draw(sprite,mesh,clip,i-1,0,airborne,equipped,rage,speed,face,Time.deltaTime);
        // The public clock divides and multiplies by FPS. If the round trip
        // crossed a boundary, trust the actual tk2d cell for the side of it.
        int tick=(int)raw;
        float t=raw-tick;
        if(ClockIndex(clip,tick)!=i)t=t>.5f?0f:1f;
        return Draw(sprite,mesh,clip,i,t,airborne,equipped,rage,speed,face,Time.deltaTime);
    }
    void StopFrame(){
        across=false;crossingActor=null;
        Hide();
    }
    void LateUpdate(){
        if(paths==null)return;
        try{
            Select();
            if(Ready&&Keyboard.current!=null&&Keyboard.current.f8Key.wasPressedThisFrame)ToggleDynamics();
            if(!Ready||muted)return;
            var h=HeroController.UnsafeInstance;
            if(!h||h.cState==null){
                // During an instance handoff retain only a still-visible
                // outgoing actor. Never move a pose onto the new instance.
                if(across&&crossingActor&&crossingActor==heroSprite&&SourceVisible(heroSprite,heroMesh)){
                    Present(heroSprite,heroMesh,null,false,null,false,true,false);return;
                }
                StopFrame();return;
            }
            if(h.cState.dead||h.cState.hazardDeath||h.cState.hazardRespawning||h.cState.swimming){
                StopFrame();return;
            }
            if(hero!=h||!heroSprite||!heroMesh){
                StopFrame();hero=h;heroSprite=h.GetComponent<tk2dSprite>();heroMesh=h.GetComponent<MeshRenderer>();
                body=h.GetComponent<Rigidbody2D>();
            }
            var c=h.cState;
            bool inAir=!c.onGround&&!c.wallSliding&&!c.wallClinging&&!c.wallScrambling;
            bool transition=c.transitioning||h.transitionState!=GlobalEnums.HeroTransitionState.WAITING_TO_TRANSITION;
            var controller=h.AnimCtrl;
            if(Present(heroSprite,heroMesh,controller?controller.animator:null,inAir,h.CurrentConfigGroup,
                       h.WarriorState.IsInRageMode,transition,h.isActiveAndEnabled)&&!announced){
                announced=true;Logger.LogInfo("Live rig active on "+heroSprite.CurrentSprite.name);
            }
        }catch(Exception error){
            if(failed){Release();paths=null;}
            Fail(error);
        }finally{UpdateBadge(false);}
    }
}
