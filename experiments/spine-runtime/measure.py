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

def profile(go,parent=None):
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

def clips(name):
    lib=next(o for o in dyn.objects if has_field(o,'clips') and
             o.read_typetree()['m_GameObject']['m_PathID'] and
             cname(obj(o,o.read_typetree()['m_GameObject']))==name)
    return {c['name']:c for c in lib.read_typetree()['clips'] if c['frames']}

def extract(group,lib,colname,bundle):
    rage=group=='Rage'
    basegroup=next(g for g in cfg if groupname(g)==('Warrior' if rage else group))
    group=ht['specialConfigs'][0] if rage else basegroup
    tracks=clips(lib)
    en=UnityPy.load(str(base/('herocollections_assets_'+bundle+'.bundle')))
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
        if cname(child)=='RecoilStab':
            targets['RecoilStab']=child
    for k,go in targets.items():
        if not go or k=='TauntSlash':
            continue
        t=profile(go)
        if k=='ChargeSlash':
            t['effect']='NA Charged Effect' if lib=='Knight' else 'Slash_Charged Effect'
            t['parts']=[x for x in (profile(c,t) for c in children(go)) if x['poly']]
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
                t['frames'].append(dict(event=f['eventInfo'] if f['triggerEvent'] else None,ink=shape(pts)))
        result[k]=t
    print(lib,'attack profiles',len(result))
    return result

info={'game':version,'Hunter':extract('Default','Knight','Knight','shared'),
      'Wanderer':extract('Wanderer','Hornet CrestWeapon Dagger Anim','Hornet CrestWeapon Dagger Cln','crestwanderer'),
      'Warrior':extract('Warrior','Hornet CrestWeapon Warrior Anim','Hornet CrestWeapon Warrior Cln','crestbeast'),
      'Rage':extract('Rage','Hornet CrestWeapon Warrior Anim','Hornet CrestWeapon Warrior Cln','crestbeast'),
      'Shaman':extract('Shaman','Hornet CrestWeapon Shaman Anim','Hornet CrestWeapon Shaman Cln','crestshaman')}
dest.mkdir(parents=True,exist_ok=True)
(dest/'ranges.json').write_text(json.dumps(info,indent=2),encoding='utf8')
