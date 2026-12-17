# Prawdziwy ruch myszy na ekranie X (rozszerzenie XTest), od (x0,y0) do (x1,y1) w n krokach. Ekran z DISPLAY.
# Potrzebuje python-xlib (pip install python-xlib).
import os, sys, time
from Xlib import X, display
from Xlib.ext import xtest
d = display.Display(os.environ.get('DISPLAY', ':99'))
x0, y0, x1, y1, n = map(int, sys.argv[1:6])
for i in range(n + 1):
    xtest.fake_input(d, X.MotionNotify, x=round(x0 + (x1 - x0) * i / n), y=round(y0 + (y1 - y0) * i / n))
    d.sync(); time.sleep(0.02)
