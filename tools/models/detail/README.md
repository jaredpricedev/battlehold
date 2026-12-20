# Detailed mesh builder (round 8)

SDF models meshed to triangle budgets. Build the library first:

    g++ -O3 -march=native -ffast-math -shared -fPIC model.cpp -o model.so

Then `./build.sh all` (about 5 min). The script was written for the workspace layout (`out/` next to it, then `../out`); point those copies at `../../web/` to rebuild the game meshes from here.
