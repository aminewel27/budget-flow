#!/usr/bin/env python3
# A2 (2026.12.70): raccoglie raggi e ombre sparsi del CSS di index.html in variabili.
# Idempotente: si può rieseguire su una copia unita (merge) senza effetti doppi.
# Uso: python3 dev/tools/a2_tokens.py index.html
# Con il raggio «medio» (predefinito) l'aspetto non cambia: 10/12/14/16 px diventano variabili con lo stesso valore;
# con «Angoli piccoli/grandi» (Impostazioni › Aspetto) ora seguono la scelta anche tessere, pastiglie e riquadri interni.
import re,sys
p=sys.argv[1] if len(sys.argv)>1 else 'index.html'
s=open(p,encoding='utf-8').read()
a=s.index('<style>');b=s.index('</style>',a)
css=s[a:b]
RAD={'10':'var(--r-xs)','12':'var(--r-ctl)','14':'var(--radius-sm)','16':'var(--r-md)'}
n0=len(css)
css,nr=re.subn(r'border-radius:(10|12|14|16)px(?=[;}!])',lambda m:'border-radius:'+RAD[m.group(1)],css)
SH=[(r'box-shadow:0 (?:10|12)px 30px rgba\(0,0,0,\.(?:22|25|3)\)','box-shadow:var(--shadow-pop)'),
    (r'box-shadow:0 6px 1[68]px color-mix\(in srgb,var\(--accent\) 38%,transparent\)','box-shadow:var(--shadow-accent)'),
    (r'box-shadow:0 0 0 4px var\(--accent-soft\)(?=[;}!])','box-shadow:var(--ring)')]
ns=0
for pat,rep in SH:css,k=re.subn(pat,rep,css);ns+=k
s=s[:a]+css+s[b:]
open(p,'w',encoding='utf-8').write(s)
print(f'{p}: {nr} raggi e {ns} ombre in variabili ({n0}→{len(css)} byte di CSS)')
