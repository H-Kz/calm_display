from sky import *
im,st=project('aurora',104,-4,-52,78,nstar=4200); import os; os.makedirs('D:/calm-mode/assets/aurora',exist_ok=True); st.tofile('D:/calm-mode/assets/aurora/stars.bin'); print(st.nbytes)
