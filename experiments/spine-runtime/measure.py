"""Read extents and timing only from the local game, without exporting game textures."""
import json
import math
import os
import runpy
import sys
import warnings
from pathlib import Path

import UnityPy

ROOT=Path(os.environ['SILKSONG_MOTION_ROOT'])
sys.path.insert(0,str(ROOT/'scripts'))
from scan import geometry, read_game
helpers=runpy.run_path(str(ROOT/'scripts/scan-reaper511.py'))
samples, has_field = helpers['samples'], helpers['has_field']
game=Path(sys.argv[1])
dest=Path(sys.argv[2])
version=read_game(game)[0]
if version!='1.1.33404':
    raise RuntimeError('Review attack references on game '+version)
def obj(o,r):
 if not r['m_FileID'] and r['m_PathID']: return o.assets_file.objects[r['m_PathID']]
def cname(o):
 return o.peek_name() if o else None
base=game/'Hollow Knight Silksong_Data/StreamingAssets/aa/StandaloneWindows64'
env=UnityPy.load(str(base/'heroloading_assets_all.bundle'))
hero=next(o for o in env.objects if has_field(o,'RUN_SPEED') and has_field(o,'configs'))
ht=hero.read_typetree()
cfg=ht['configs']
def comps(go):
 return [obj(go,c['component']) for c in go.read_typetree()['m_Component']]
def groupname(g):return cname(obj(hero,g['ActiveRoot']))
def v(s):return tuple(round(i,3) for i in s.values())

def tr(go):
    return next(c.read_typetree() for c in comps(go) if c.type.name=='Transform')

def children(go):
    for c in tr(go)['m_Children']:
        co=obj(go,c)
        yield obj(co,co.read_typetree()['m_GameObject'])

def coord(x,y,t):
    p=t['pos']
    s=t['scale']
    co,si=math.cos(t['angle']),math.sin(t['angle'])
    return p[0]+s[0]*x*co-s[1]*y*si,p[1]+s[0]*x*si+s[1]*y*co

def profile(go,parent=None,outer=None):
    transform=tr(go)
    q=transform['m_LocalRotation']
    t=dict(name=cname(go),pos=list(transform['m_LocalPosition'].values())[:2],
           angle=2*math.atan2(q['z'],q['w']),scale=list(transform['m_LocalScale'].values())[:2])
    contours=[]
    for c in comps(go):
        if c.type.name=='PolygonCollider2D':
            shape=c.read_typetree()
            for path in shape['m_Points']['m_Paths']:
                contours.append([(p['x']+shape['m_Offset']['x'],p['y']+shape['m_Offset']['y']) for p in path])
        if has_field(c,'travelDistance') and has_field(c,'travelDuration'):
            d=c.read_typetree()
            t['travel']=[d['travelDistance'],d['travelDuration']]
        if has_field(c,'longNeedleScale'):
            d=c.read_typetree()
            t['scale']=list(d['scale'].values())[:2]
            t['long']=list(d['longNeedleScale'].values())[:2] if d['overrideLongNeedleScale'] else True
            if d.get('animName'):
                t['effect']=d['animName']
    def screen(x,y):
        a,b=coord(x,y,t)
        if parent:
            a,b=coord(a,b,parent)
        if outer:
            a,b=coord(a,b,outer)
        return [round(-64*a,3),round(-64*b,3)]
    t['poly']=[[screen(*p) for p in points] for points in contours]
    return t

def shape(points):
    if not points:
        return None
    # Sample one extremum per axis and the reach in a small set of horizontal
    # and vertical strips. Only numeric distances leave this process.
    l,r=min(p[0] for p in points),max(p[0] for p in points)
    b,t=max(p[1] for p in points),min(p[1] for p in points)
    return dict(box=[round(x,2) for x in (l,t,r,b)],
                sides=[[round(a,2),round(z,2)] for a,z in [
                    min(points,key=lambda p:p[0]),min(points,key=lambda p:p[1]),
                    max(points,key=lambda p:p[0]),max(points,key=lambda p:p[1])]])

dyn=UnityPy.load(str(base/'herodynamic_assets_all.bundle'))

def clips(name,source=dyn):
    lib=next(o for o in source.objects if has_field(o,'clips') and
             o.read_typetree()['m_GameObject']['m_PathID'] and
             cname(obj(o,o.read_typetree()['m_GameObject']))==name)
    return {c['name']:c for c in lib.read_typetree()['clips'] if c['frames']}

def extract(group,lib,colname,bundle):
    rage=group=='Rage'
    basegroup=next(g for g in cfg if groupname(g)==('Warrior' if rage else group))
    group=ht['specialConfigs'][0] if rage else basegroup
    crest=groupname(basegroup)
    if crest=='Seafarer':
        en=UnityPy.load(str(base/'dataassets_assets_assets/dataassets/herocontrollerconfigs.bundle'))
        tracks=clips(lib,en)
    else:
        en=UnityPy.load(str(base/('herocollections_assets_'+bundle+'.bundle')))
        tracks=clips(lib)
    col=next(o for o in en.objects if has_field(o,'spriteDefinitions') and o.read_typetree()['spriteCollectionName']==colname)
    tree=col.read_typetree()
    textures={}
    result={}
    targets={k:obj(hero,group[k]) for k in list(group)[2:]}
    for child in children(obj(hero,basegroup['ActiveRoot'])):
        if cname(child)==('DashSlash Rage' if rage else 'DashSlash') and groupname(basegroup) in ('Warrior','Shaman'):
            targets['DashStab']=child
        if cname(child)==('SpinSlashRage' if rage else 'SpinSlash'):
            targets['Spin']=child
        if crest=='Scythe' and cname(child) in ('DownSlash New','DashUpper Slash'):
            targets['DownNew' if cname(child)=='DownSlash New' else 'DashUpper']=child
        if crest in ('Toolmaster','Witch','Seafarer'):
            extra={'DownSlash New':'DownNew','DownSlash New Charged':'DownPower',
                   'Dash Stab Charged':'DashPower','RevengeSlash':'Revenge',
                   'Downstab':'Downstab','Slash Tear':'Tear','AltSlash Tear':'AltTear',
                   'UpSlash Tear':'UpTear','Downstab Tear':'DownTear','Dash Attack Tear':'DashTear'}
            if crest=='Seafarer':
                extra['Dash Stab']='DashStab'
            if cname(child) in extra:
                targets[extra[cname(child)]]=child
        if cname(child)=='RecoilStab':
            targets['RecoilStab']=child
    if crest=='Witch':
        for ch in children(targets['DashStab']):
            if cname(ch) in ('Dash Stab 1','Dash Stab 2'):
                targets['Dash'+cname(ch)[-1]]=ch
    for k,go in targets.items():
        if not go or k=='TauntSlash':
            continue
        t=profile(go)
        if crest=='Scythe' and k=='DashUpper':
            t['extra']=profile(next(ch for ch in children(go) if cname(ch)=='Extra Damager'),t)
        if k in ('Dash1','Dash2'):
            parent=profile(targets['DashStab'])
            t=profile(go,parent)
            assert abs(parent['angle'])<1e-5 and abs(t['angle'])<1e-5
            t['pivot']=list(coord(*t['pos'],parent))
            t['parent']={key:parent[key] for key in ('name','scale','pos')}
            t['effect']='DashStabEffect '+k[-1]
        if k=='ChargeSlash':
            t['effect']='NA Charged Effect' if lib=='Knight' else 'Slash_Charged Effect'
            t['parts']=[x for x in (profile(c,t) for c in children(go)) if x['poly']]
            if crest=='Toolmaster':
                carrier=next(c for c in children(go) if cname(c)=='damager')
                tip=next(c for c in children(carrier) if cname(c)=='damager front')
                t['parts']=[profile(tip,profile(carrier),t)]
        if k=='DashStab' and 'effect' not in t:
            t['effect']='DashStabEffect'
        if t.get('effect') in tracks:
            clip=tracks[t['effect']]
            t['fps']=clip['fps']
            t['frames']=[]
            for f in clip['frames']:
                if f['spriteCollection']['m_PathID']!=col.path_id:
                    # Shaman's first two effect cells reference Knight's blank.
                    assert bundle=='crestshaman' and f['spriteId']==717 and len(t['frames'])<2
                    t['frames'].append(dict(event=None,ink=None))
                    continue
                slot=tree['spriteDefinitions'][f['spriteId']]
                if not slot['name']:
                    assert k=='Revenge'
                    t['frames'].append(dict(event=None,ink=None))
                    continue
                page=slot['materialId']
                if page not in textures:
                    # Screen and regular materials can share one texture.
                    mat=obj(col,tree['materials'][page])
                    tex=obj(mat,dict(mat.read_typetree()['m_SavedProperties']['m_TexEnvs'])['_MainTex']['m_Texture']) if mat else None
                    if not tex:
                        tex=obj(col,tree['textures'][page])
                    textures[page]=tex.read().image
                ref=({'x':t['pos'][0],'y':t['pos'][1]}, {'x':t['scale'][0],'y':t['scale'][1]},t['angle'])
                pts=samples(textures[page],slot,ref)
                if 'parent' in t:
                    pts=[(-64*a,-64*b) for a,b in (coord(-x/64,-y/64,parent) for x,y in pts)]
                t['frames'].append(dict(event=f['eventInfo'] if f['triggerEvent'] else None,ink=shape(pts)))
        result[k]=t
    if crest=='Witch':
        # Anonymous 1x1 cells reuse the same blank. Preserve the real
        # seven-slot clock even though the sprite index lists only 4 and 6.
        names=[tree['spriteDefinitions'][f['spriteId']]['name'] for f in tracks['Revenge Slash']['frames']]
        assert [i for i,n in enumerate(names) if n]==[4,6]
        result['Revenge']['bodyIDs']=[f['spriteId'] for f in tracks['Revenge Slash']['frames']]
    print(lib,'attack profiles',len(result))
    return result

info={'game':version,'Hunter':extract('Default','Knight','Knight','shared'),
      'Wanderer':extract('Wanderer','Hornet CrestWeapon Dagger Anim','Hornet CrestWeapon Dagger Cln','crestwanderer'),
      'Warrior':extract('Warrior','Hornet CrestWeapon Warrior Anim','Hornet CrestWeapon Warrior Cln','crestbeast'),
      'Rage':extract('Rage','Hornet CrestWeapon Warrior Anim','Hornet CrestWeapon Warrior Cln','crestbeast'),
      'Shaman':extract('Shaman','Hornet CrestWeapon Shaman Anim','Hornet CrestWeapon Shaman Cln','crestshaman'),
      'Toolmaster':extract('Toolmaster','Hornet CrestWeapon Drill Lance Anim','Hornet CrestWeapon Drill Lance Cln','crestarchitect'),
      'Witch':extract('Witch','Hornet CrestWeapon Whip Anim','Hornet CrestWeapon Whip Cln','crestwitch'),
      'Reaper':extract('Scythe','Hornet CrestWeapon Scythe Anim','Hornet CrestWeapon Scythe','crestreaper'),
      'Seafarer':extract('Seafarer','Hornet CrestWeapon Seafarer Anim','Hornet CrestWeapon Seafarer Cln',None)}
# Reaper charge uses a Unity SpriteRenderer as opposed to a tk2d slash.
# Read only the clip mapping and the numeric activation times for the test.
def charge_clock():
    import struct
    import zlib
    owner=next(g for g in cfg if groupname(g)=='Scythe')
    charge=obj(hero,owner['ChargeSlash'])
    ctrl=next(c.read_typetree()['m_Controller'] for c in comps(charge) if c.type.name=='Animator')
    assets=UnityPy.load(str(base/'animations_assets_shared.bundle'))
    controller=next(o for o in assets.objects if o.path_id==ctrl['m_PathID'])
    seq=controller.read_typetree()['m_AnimationClips']
    assert len(seq)==1 and cname(controller)=='Charge Slash Scythe'
    anim=obj(controller,seq[0]).read_typetree()
    table=anim['m_ClipBindingConstant']
    bindings=table['genericBindings']
    layers={zlib.crc32(cname(c).encode()):cname(c) for c in children(charge)}
    assert len(bindings)==4 and bindings[-1]['isPPtrCurve']
    batch=anim['m_MuscleClip']['m_Clip']['data']['m_StreamedClip']['data']
    raw=struct.pack('<%dI'%len(batch),*batch)
    at=0
    state={}
    frames=[]
    while at<len(raw):
        stamp,n=struct.unpack_from('<fi',raw,at)
        at+=8
        for _ in range(n):
            idx,value=struct.unpack_from('<i12xf',raw,at)
            at+=20
            state[idx]=int(value)
        if stamp>=0 and n:
            frames.append(dict(t=round(stamp*anim['m_SampleRate'],4),sprite=state[3],
                               colliders=[layers[bindings[j]['path']] for j in range(3) if state[j]]))
    assert [x['sprite'] for x in frames]==list(range(6))
    return dict(clip=anim['m_Name'],fps=anim['m_SampleRate'],sequence=frames)

info['Reaper']['ChargeSlash']['clock']=charge_clock()
dest.mkdir(parents=True,exist_ok=True)
(dest/'ranges.json').write_text(json.dumps(info,indent=2),encoding='utf8')
