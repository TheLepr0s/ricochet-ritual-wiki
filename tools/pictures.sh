#!/bin/sh
# Take every picture the site uses: the enemies' and companions' walk cycles, the maps, the
# bosses, the skins and the orbs, and films of the abilities, the bosses' moves and what each
# enemy does (docs/assets/gif). Needs LOVE and the game (RR_GAME, or a checkout beside this one).
#
#   tools/pictures.sh [enemies] [places] [bosses] [looks] [abilities] [moves] [attacks]
#                                                              (all of them by default)
#
# Nothing it opens is ever on the screen: the game's Tools/tests/quiet_window.sh gives each run
# a desktop of its own.
set -e
WIKI="$(cd "$(dirname "$0")/.." && pwd)"
export RR_WIKI="$WIKI"
GAME="${RR_GAME:-$WIKI/../game_jam}"
LOVE="${LOVE:-/c/Program Files/LOVE/lovec.exe}"
IMG="$WIKI/docs/assets/img"
STAGE="$WIKI/tools/.stage-pictures"
trap 'rm -rf "$STAGE"' EXIT INT TERM
rm -rf "$STAGE"; mkdir -p "$STAGE/a" "$STAGE/game" "$IMG/enemies" "$IMG/pets" "$IMG/maps" "$IMG/skins" "$IMG/orbs"
[ $# -gt 0 ] || set -- enemies places bosses looks abilities moves attacks

cd "$GAME"
. Tools/tests/quiet_window.sh
case " $* " in *" places "*|*" bosses "*|*" looks "*|*" abilities "*|*" moves "*|*" attacks "*)
    tar --exclude=./.git --exclude=./dist --exclude=./Tools/sounds --exclude=./Tools/art -cf - . | (cd "$STAGE/game" && tar -xf -)
    mv "$STAGE/game/main.lua" "$STAGE/game/game_main.lua"
    cp "$WIKI/tools/scenes_main.lua" "$STAGE/game/main.lua"
    cp Tools/tests/harness_windowed.lua "$STAGE/game/"
    quiet_conf "$STAGE/game/conf.lua" ;;
esac
for what in "$@"; do
    if [ "$what" = enemies ]; then
        cp "$WIKI/tools/portraits_main.lua" "$STAGE/a/main.lua"; cp "$WIKI/tools/harness_conf.lua" "$STAGE/a/conf.lua"
        hidden "$STAGE/$what.txt" "$LOVE" "$(cygpath -m "$STAGE/a")" &
    elif [ "$what" = abilities ] || [ "$what" = moves ] || [ "$what" = attacks ]; then
        mkdir -p "$STAGE/film"                                    # one after another, three at a time
        wait
        for k in 1 2 3; do hidden "$STAGE/$what$k.txt" "$LOVE" "$(cygpath -m "$STAGE/game")" "$(cygpath -m "$STAGE/film")" "$what" $k/3 & done
        wait
    else
        hidden "$STAGE/$what.txt" "$LOVE" "$(cygpath -m "$STAGE/game")" "$(cygpath -m "$IMG")" "$what" &
    fi
done
wait
if [ -d "$STAGE/film" ]; then
    mkdir -p "$WIKI/docs/assets/gif"
    node "$WIKI/tools/gif.mjs" "$(cygpath -m "$STAGE/film")" "$(cygpath -m "$WIKI/docs/assets/gif")"
fi
if grep -h "ERROR\|^Error" "$STAGE"/*.txt; then exit 1; fi
echo "pictures: $*"
