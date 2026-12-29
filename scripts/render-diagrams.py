from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import math

OUT=Path(__file__).resolve().parent.parent / 'assets'
BG='#0B121C'; GRID='#101D29'; CARD='#172536'; LEAD='#1A3248'; BORDER='#43566B'; TEXT='#F4F7FA'; MUTED='#AAB9C9'; AMBER='#F2B571'; ACTIVE='#FACC91'; GATE='#3C2C21'; GREEN='#70D8B3'; RED='#D19990'
FONT='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
BOLD='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def font(n,b=False): return ImageFont.truetype(BOLD if b else FONT,n)
def center(d,xy,text,size=25,fill=TEXT,bold=False):
 d.text(xy,text,font=font(size,bold),fill=fill,anchor='mm')
def line(d,pts,fill,width=3):
 d.line(pts,fill=fill,width=width,joint='curve')
def arrow(d,pts,fill,width=3):
 line(d,pts,fill,width);(ax,ay),(bx,by)=pts[-2:]; angle=math.atan2(by-ay,bx-ax)
 d.polygon([(bx,by),(bx-10*math.cos(angle-.52),by-10*math.sin(angle-.52)),(bx-10*math.cos(angle+.52),by-10*math.sin(angle+.52))],fill=fill)
def point_at(pts,p):
 lens=[math.dist(a,b) for a,b in zip(pts,pts[1:])]; t=p*sum(lens)
 for a,b,l in zip(pts,pts[1:],lens):
  if t<=l: return (a[0]+(b[0]-a[0])*t/l,a[1]+(b[1]-a[1])*t/l)
  t-=l
 return pts[-1]
def base(w,h):
 im=Image.new('RGB',(w,h),BG); d=ImageDraw.Draw(im)
 for x in range(20,w,40): d.line((x,0,x,h),fill=GRID)
 for y in range(20,h,40): d.line((0,y,w,y),fill=GRID)
 return im,d
def box(d,b,title,sub,kind,active):
 x,y,x2,y2=b; fill={'lead':LEAD,'gate':GATE,'done':'#15362F'}.get(kind,CARD)
 outline=GREEN if kind=='done' and active else AMBER if active else BORDER
 d.rounded_rectangle(b,radius=13,fill=fill,outline=outline,width=4 if active else 2)
 d.rounded_rectangle((x+11,y+13,x+16,y2-13),radius=2,fill=outline)
 center(d,((x+x2)//2,y+(y2-y)//2-11 if sub else (y+y2)//2),title,24 if x2-x>270 else 20,bold=True)
 if sub:center(d,((x+x2)//2,y+(y2-y)//2+17),sub,17,MUTED)
def render(name,w,h,nodes,edges,stages,labels,footer):
 frames=[]; steps=6
 for f in range(len(stages)*steps):
  i=f//steps;p=((f%steps)+.35)/steps; ids,active_edges=stages[i]
  im,d=base(w,h)
  # All edges remain visible, including before the first animation completes.
  for k,pts in edges.items():
   sel=k in active_edges
   color=AMBER if sel else (RED if k=='reject' else BORDER)
   arrow(d,pts,color,4 if sel else 3)
   if sel:
    x,y=point_at(pts,p);d.ellipse((x-9,y-9,x+9,y+9),fill='#694B31');d.ellipse((x-4,y-4,x+4,y+4),fill=ACTIVE)
  for key,b,title,sub,kind in nodes:box(d,b,title,sub,kind,key in ids)
  for xy,t,c in labels: center(d,xy,t,17,c,True)
  center(d,(w//2,h-21),footer,15,MUTED)
  frames.append(im.quantize(colors=48))
 
 frames[0].save(OUT/(name+'.gif'),save_all=True,append_images=frames[1:],loop=0,duration=115,optimize=True,disposal=1)
 print(name,len(frames),'frames',w,h,(OUT/(name+'.gif')).stat().st_size)

# Full workflow: compact, vertical reading order with two independent branches.
nodes=[
 ('human',(108,22,532,96),'Human operator','Authorizes scope','lead'),
 ('super',(108,126,532,200),'Supervisor','Scope · contracts · DAG','lead'),
 ('coord',(108,230,532,304),'Coordinator','Queue · WIP · ownership','lead'),
 ('devA',(58,346,300,418),'Developer A','Isolated worktree','worker'),
 ('devB',(340,346,582,418),'Developer B','Isolated worktree','worker'),
 ('handoff',(108,460,532,534),'Handoff','Commit SHA + evidence','worker'),
 ('qa',(58,576,300,648),'Independent QA','Acceptance criteria','gate'),
 ('review',(340,576,582,648),'Code review','Independent reviewer','gate'),
 ('gate',(108,690,532,764),'Both gates pass?','Same commit SHA','gate'),
 ('pr',(108,818,532,892),'Accepted for integration','PR / human decision','done')
]
edges={
 'hs':[(320,96),(320,126)],'sc':[(320,200),(320,230)],
 'da':[(320,304),(320,325),(179,325),(179,346)],'db':[(320,304),(320,325),(461,325),(461,346)],
 'ae':[(179,418),(179,439),(320,439),(320,460)],'be':[(461,418),(461,439),(320,439),(320,460)],
 'eq':[(320,534),(320,555),(179,555),(179,576)],'er':[(320,534),(320,555),(461,555),(461,576)],
 'qg':[(179,648),(179,669),(320,669),(320,690)],'rg':[(461,648),(461,669),(320,669),(320,690)],
 'yes':[(320,764),(320,818)],
 'reject':[(108,727),(25,727),(25,267),(108,267)],
 'return':[(532,855),(615,855),(615,59),(532,59)]
}
stages=[
 (['human'],[]),(['super'],['hs']),(['coord'],['sc']),(['devA','devB'],['da','db']),
 (['handoff'],['ae','be']),(['qa','review'],['eq','er']),(['gate'],['qg','rg']),
 (['coord'],['reject']),(['devA','devB'],['da','db']),(['handoff'],['ae','be']),(['qa','review'],['eq','er']),(['gate'],['qg','rg']),(['pr'],['yes']),(['human'],['return'])
]
render('workflow',640,940,nodes,edges,stages,[((376,790),'YES',GREEN),((74,749),'NO',RED)],'FORGESQUAD  /  VERIFIED DELIVERY WORKFLOW')

# Small DAG uses the same visual language and mobile-friendly vertical layout.
dag_nodes=[
 ('contract',(108,20,532,101),'T00 · Contract','Shared interface','lead'),
 ('backend',(58,159,300,241),'T01 · Backend','Owner A','worker'),
 ('front',(340,159,582,241),'T02 · Frontend','Owner B','worker'),
 ('integration',(108,299,532,380),'T03 · Integration','Waits for both tasks','done')
]
dag_edges={'ab':[(320,101),(320,130),(179,130),(179,159)],'ac':[(320,101),(320,130),(461,130),(461,159)],'bd':[(179,241),(179,270),(320,270),(320,299)],'cd':[(461,241),(461,270),(320,270),(320,299)]}
render('task-dag',640,432,dag_nodes,dag_edges,[(['contract'],[]),(['backend','front'],['ab','ac']),(['integration'],['bd','cd']),(['integration'],[])],[],'FORGESQUAD  /  PARALLEL TASK DEPENDENCIES')
