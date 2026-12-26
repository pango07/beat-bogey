import pickle,numpy as np,glob,shapely
W=pickle.load(open('W.pkl','rb')); I=[];X=[];Y=[]
for f in glob.glob('n/*.npz'): d=np.load(f); I.append(d['i']);X.append(d['x']);Y.append(d['y'])
I,X,Y=map(np.concatenate,(I,X,Y)); k=np.argsort(I,kind='stable'); I,X,Y=I[k],X[k],Y[k]; print('nodes',len(I))
H=[]; miss=0
for i,t,ns,_ in W.values():
    p=np.searchsorted(I,ns); 
    if (p>=len(I)).any() or (I[p]!=np.array(ns)).any(): miss+=1; continue
    if len(ns)<2: continue
    H.append((i,t,np.c_[X[p],Y[p]]))
pickle.dump(H,open('H.pkl','wb'),4); a=np.array([h[2][0] for h in H]); us=((a[:,0]>-125)&(a[:,0]<-66.8)&(a[:,1]>24.4)&(a[:,1]<49.5)).sum(); print(len(H),'lines, missing',miss,'US box',us)
