import pickle,sys
C=pickle.load(open('C.pkl','rb')); O=pickle.load(open('OUT.pkl','rb')); j={o['c'] for o in O if o['holes'] or (o['why']!=['no hole lines drawn'] and o['n']>=9)}
pickle.dump([(b[0]-.003,b[1]-.003,b[2]+.003,b[3]+.003) for i in j for b in [C[i]['g'].bounds]],open('boxes.pkl','wb')); print(len(j))
