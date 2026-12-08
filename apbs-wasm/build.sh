#!/bin/bash
# Build APBS (finite-difference solver only, no FETK finite elements) to WebAssembly.
# A feasibility trial (Dec 2026); not used by ShikaMol. Run in an empty folder:
#   bash build.sh            -> apbs.js + apbs.wasm (and apbs_native for comparison)
set -e
APBS_COMMIT=1fcfba717d00ec2af6691d27b1ba4168ae60c9b0     # APBS 3.5.0 (main, Nov 2026)
FETK_COMMIT=9e803a3893ae267b8e0a5a2a3aaf49e0845ccc25     # the FETK version APBS's CMakeLists.txt asks for

[ -d src ]  || git clone -q https://github.com/Electrostatics/apbs.git src
git -C src checkout -q $APBS_COMMIT
[ -d fetk ] || git clone -q https://github.com/Electrostatics/FETK.git fetk
git -C fetk checkout -q $FETK_COMMIT
if [ ! -d emsdk ]; then
  git clone -q --depth 1 https://github.com/emscripten-core/emsdk.git
  (cd emsdk && ./emsdk install latest && ./emsdk activate latest)
fi

# apbs.h includes the finite-element headers unconditionally; they need FETK's MC, which is not built
python3 - <<'PY'
p = 'src/src/apbs.h'; s = open(p).read()
a = '#include "fem/vfetk.h"\n#include "fem/vpee.h"'
if '#ifdef HAVE_MC\n' + a not in s:
    s = s.replace(a, '#ifdef HAVE_MC\n' + a + '\n#endif'); open(p, 'w').write(s)
PY

# configuration headers that CMake would write
mkdir -p inc/maloc
# base/ and aaa_inc/ both have a maloc.h; the one in aaa_inc (which includes all parts) is the one wanted
for f in fetk/maloc/src/*/maloc/*.h; do cp -f $f inc/maloc/; done
cp -f fetk/maloc/src/aaa_inc/maloc/maloc.h inc/maloc/maloc.h
cat > inc/apbscfg.h <<'H'
#define PACKAGE_STRING "APBS 3.5.0 (WebAssembly trial)"
#define VAPBSQUIET
#define HAVE_TIME_FUNC
#define HAVE_RAND_FUNC
#define HAVE_SRAND_FUNC
#define FLOAT_EPSILON 1.19209290e-07
#define DOUBLE_EPSILON 2.2204460492503131e-16
H
python3 - <<'PY'
import re
on = {'HAVE_FCNTL_H', 'HAVE_INTTYPES_H', 'HAVE_MEMORY_H', 'HAVE_STDINT_H', 'HAVE_STDLIB_H', 'HAVE_STRINGS_H', 'HAVE_STRING_H',
      'HAVE_SYS_STAT_H', 'HAVE_SYS_TIME_H', 'HAVE_SYS_TIMES_H', 'HAVE_SYS_TYPES_H', 'HAVE_UNISTD_H', 'HAVE_GETCWD', 'STDC_HEADERS',
      # maloc's socket I/O must compile even though APBS reads files only
      'HAVE_SYS_SOCKET_H', 'HAVE_NETDB_H', 'HAVE_ARPA_INET_H', 'HAVE_SYS_UN_H', 'HAVE_SYS_WAIT_H'}
out = []
for l in open('fetk/maloc/src/config/maloccf.h.in'):
    m = re.match(r'#cmakedefine (\w+)', l)
    out.append((f'#define {m.group(1)}\n' if m.group(1) in on else f'/* #undef {m.group(1)} */\n') if m else l)
open('inc/maloccf.h', 'w').write(''.join(out))
PY

M=fetk/maloc/src; A=src/src
SRCS="$M/base/maloc_base.c $(ls $M/vsys/*.c) $(ls $M/psh/*.c) $M/vsh/vsh.c $M/vsh/vpup.c $M/vsh/vlex.c $M/vsh/vyacc.c $M/vsh/vpars.c
 $(ls $A/generic/*.c) $(ls $A/mg/*.c) $(ls $A/pmgc/*.c) $A/routines.c $A/main.c"
INC="-Iinc -Iinc/maloc -I$A -I$A/generic -I$A/mg -I$A/pmgc -I$M/vsys -I$M/psh -I$M/vsh -I$M/base"
compile() {   # compile CC OUTDIR
  mkdir -p $2
  for f in $SRCS; do $1 -O2 -w -DHAVE_CONFIG_H $INC -c $f -o $2/$(echo $f | tr / _).o; done
}

compile gcc obj_native
gcc obj_native/*.o -o apbs_native -lm

source emsdk/emsdk_env.sh > /dev/null
compile emcc obj_wasm
# the default 64 KB stack overflows while parsing the input file; 2.3 GB are needed for PDB2PQR's default grid
emcc obj_wasm/*.o -O2 -o apbs.js -lm \
  -sSTACK_SIZE=8MB -sINITIAL_MEMORY=64MB -sALLOW_MEMORY_GROWTH=1 -sMAXIMUM_MEMORY=4GB \
  -sMODULARIZE=1 -sEXPORT_NAME=APBS -sEXIT_RUNTIME=1 -sINVOKE_RUN=0 \
  -sENVIRONMENT=web,worker,node -sEXPORTED_RUNTIME_METHODS=FS,callMain
ls -la apbs.js apbs.wasm apbs_native
