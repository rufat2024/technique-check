import json,numpy as np,sys,struct
G=sys.argv[1] if len(sys.argv)>1 else 'male'
V=[];F=[];cur=None
for l in open('base.obj'):
    if l.startswith('v '):V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '):cur=l.split()[1]
    elif l.startswith('f ') and cur=='body':F.append([int(p.split('/')[0])-1 for p in l.split()[1:]])
V=np.array(V,np.float32)
def tgt(n):
    D=np.zeros_like(V)
    for l in open(n):
        if l[0] in '#\n':continue
        p=l.split();D[int(p[0])]=[float(p[1]),float(p[2]),float(p[3])]
    return D
base=V+tgt('caucasian-%s-young.target'%G)
M={k:tgt('universal-%s-young-%s.target'%(G,v)) for k,v in {'muscle':'maxmuscle-averageweight','weak':'minmuscle-averageweight','fat':'averagemuscle-maxweight','thin':'averagemuscle-minweight','fatmuscle':'maxmuscle-maxweight'}.items()}
M['fatmuscle']=M['fatmuscle']-M['fat']-M['muscle']   # поправка к сумме
sk=json.load(open('default.mhskel'));W=json.load(open('default_weights.mhw'))['weights']
jp=lambda n:base[sk['joints'][n]].mean(0)
KEEP=['root','spine05','spine03','spine02','neck01','head','clavicle.L','upperarm01.L','lowerarm01.L','wrist.L','clavicle.R','upperarm01.R','lowerarm01.R','wrist.R','upperleg01.L','lowerleg01.L','foot.L','upperleg01.R','lowerleg01.R','foot.R']
def up(n):
    while n not in KEEP:n=sk['bones'][n]['parent'] or 'root'
    return n
used=sorted(set(i for f in F for i in f));N=len(used);rm={o:i for i,o in enumerate(used)}
nb=len(KEEP);WW=np.zeros((len(V),nb),np.float32);DOM=np.zeros((len(V),len(W)),np.float32);names=list(W)
for bi,(b,L) in enumerate(W.items()):
    k=KEEP.index(up(b))
    for v,w in L:WW[v,k]+=w;DOM[v,bi]=w
dom=[names[i] for i in DOM.argmax(1)]
tris=[]
for f in F:
    f=[rm[i] for i in f]
    for i in range(1,len(f)-1):tris.append([f[0],f[i],f[i+1]])
tris=np.array(tris,np.uint16);P=base[used].copy();gy=P[:,1].min();P[:,1]-=gy
WW=WW[used];WW/=np.maximum(WW.sum(1,keepdims=True),1e-6);idx=np.argsort(-WW,1)[:,:4];wt=np.take_along_axis(WW,idx,1);wt/=wt.sum(1,keepdims=True)
# нормали
nrm=np.zeros_like(P);a,b,c=P[tris[:,0]],P[tris[:,1]],P[tris[:,2]];fn=np.cross(b-a,c-a)
for i in range(3):np.add.at(nrm,tris[:,i],fn)
nrm/=np.maximum(np.linalg.norm(nrm,axis=1,keepdims=True),1e-9)
bones=[]
CH={'root':'spine05','spine05':'spine03','spine03':'spine02','spine02':'neck01','neck01':'head'}
for n in KEEP:
    b=sk['bones'][n];h=jp(b['head']);par=None if n=='root' else up(sk['bones'][n]['parent'] or 'root')
    if n in CH:t=jp(sk['bones'][CH[n]]['head'])
    elif n.startswith(('clavicle','upperarm','lowerarm','upperleg','lowerleg')):
        nx={'clavicle':'upperarm01','upperarm01':'lowerarm01','lowerarm01':'wrist','upperleg01':'lowerleg01','lowerleg01':'foot'}[n[:-2]]+n[-2:];t=jp(sk['bones'][nx]['head'])
    else:t=jp(b['tail'])
    h=h-[0,gy,0];t=t-[0,gy,0];bones.append({'n':n,'p':KEEP.index(par) if par else -1,'h':[round(float(x),4) for x in h],'t':[round(float(x),4) for x in t]})
BH={b['n']:np.array(b['h']) for b in bones}
# мышцы
MU=['none','chest','shoulders','biceps','triceps','forearms','abs','obliques','quads','calves','traps','lats','lowback','glutes','hams','shorts','top']
mu=np.zeros(N,np.uint8);cl=np.zeros(N,np.uint8);hipY=BH['upperleg01.L'][1];chestY=BH['spine02'][1];neckY=BH['neck01'][1];shx=abs(BH['upperarm01.L'][0])
for i,o in enumerate(used):
    d=dom[o];x,y,z=P[i];nz=nrm[i,2];ax=abs(x);m=0
    if d.startswith('upperleg'):m=8 if nz>-0.15 else 14
    elif d.startswith('lowerleg'):m=9
    elif d.startswith('pelvis') or d=='root':m=13 if nz<0 else (6 if y>hipY+0.6 else 0)
    elif d in('spine05','spine04'):m=(6 if ax<0.75 else 7) if nz>0.1 else (12 if ax<1.1 else 7 if nz>-0.5 else 12)
    elif d=='spine03':m=(6 if ax<0.75 else 7) if nz>0.1 else 11
    elif d in('spine02','spine01') or d.startswith('breast'):m=1 if nz>0.05 else (10 if ax<0.55 or y>neckY-0.9 else 11)
    elif d.startswith('clavicle'):m=2 if ax>shx*0.97 else (1 if nz>0.2 else 10)
    elif d.startswith('shoulder'):m=2 if ax>shx*0.72 else (1 if nz>0 else 11)
    elif d.startswith('upperarm01'):m=2 if y>BH['upperarm01.L'][1]-0.75 else (3 if nz>0 else 4)
    elif d.startswith('upperarm02'):m=3 if nz>0 else 4
    elif d.startswith('lowerarm'):m=5
    elif d.startswith('neck') and nz<0 and y<neckY+0.5:m=10
    arm=d.startswith(('upperarm','lowerarm','wrist','finger','metacarpal','shoulder','clavicle'))
    if not arm and hipY-1.15<y<hipY+0.8:cl[i]=1
    if G=='female' and not arm and chestY-0.7<y<chestY+1.0:cl[i]=1
    mu[i]=m
mk=list(M);sc=[float(np.abs(M[k][used]).max()) or 1 for k in mk]
with open('%s.bin'%G,'wb') as f:
    f.write(P.astype('<f4').tobytes());f.write(nrm.astype('<f4').tobytes());f.write(tris.astype('<u2').tobytes())
    f.write(idx.astype('u1').tobytes());f.write(np.round(wt*255).astype('u1').tobytes());f.write(mu.tobytes());f.write(cl.tobytes())
    for k,s in zip(mk,sc):f.write(np.round(M[k][used]/s*32767).astype('<i2').tobytes())
json.dump({'n':N,'t':len(tris),'bones':bones,'mus':MU,'morph':mk,'msc':[round(s,5) for s in sc]},open('%s.json'%G,'w'),separators=(',',':'))
print(G,N,len(tris),'height',P[:,1].max(),'hip',hipY,[ (b['n'],b['h']) for b in bones[:3]])
