import {
  buy,
  canInteract,
  equip,
  equippedItem,
  handlingChoice,
  itemAmount,
  myTurncount,
  runChoice,
  visitUrl,
} from "kolmafia";
import { $item, $path, EternityCodpiece, get } from "libram";

import { args, external, statusUpdate, tapped, willAscend } from "../util";

import {
  ascendInto,
  breakfast,
  hagnk,
  inPath,
  newResults,
  PathDefinition,
  prepareGash,
  trackResults,
} from "./lib";

const path = $path`11,037 Leagues Under the Sea`;
const results = newResults();

/**
 * The sea path has no prism. Mafia marks questL13Final finished when the Nautical Seaceress
 * dies, but the king is only freed (and the path left) by then visiting the council.
 */
const seaceressDefeated = () => get("questL13Final") === "finished";

const pearl = $item`unblemished pearl`;

/**
 * Gems stay in the Eternity Codpiece through ascension, so loading it with unblemished pearls
 * (+1 adventure each) before jumping smuggles five extra adventures a day into the sea. The sea
 * path uses the pearls up, so every jump restocks whatever slots are empty from the mall.
 */
function loadCodpiecePearls(): void {
  if (!EternityCodpiece.have()) return;
  // Mafia parses the codpiece page, so this picks up pearls the last run consumed
  visitUrl("inventory.php?action=docodpiece");
  const emptySlots = EternityCodpiece.SLOTS.filter((slot) => equippedItem(slot) !== pearl);
  if (emptySlots.length === 0) return;
  const toBuy = emptySlots.length - itemAmount(pearl);
  if (toBuy > 0) buy(pearl, toBuy, args.pearl_price);
  if (itemAmount(pearl) < emptySlots.length) {
    throw `Couldn't buy ${emptySlots.length} ${pearl} at ${args.pearl_price} meat or less (have ${itemAmount(pearl)})`;
  }
  for (const slot of emptySlots) {
    if (!equip(slot, pearl)) throw `Failed to put ${pearl} in ${slot}`;
  }
}

function prepareSeaGash(): void {
  prepareGash();
  loadCodpiecePearls();
}

export const sea: PathDefinition = {
  name: "sea",
  path,
  results,
  describeArgs: () => [
    `* invoke sebastian using (${args.sebastian_command})`,
    args.pearlo_command
      ? `* farm codpiece pearls using (${args.pearlo_command})`
      : "* do not farm codpiece pearls",
    `* restock codpiece pearls at up to (${args.pearl_price}) meat each`,
  ],
  quest: {
    name: "sea",
    tasks: [
      {
        name: "sea gash",
        prepare: prepareSeaGash,
        ready: () => tapped(true) && willAscend(),
        completed: () => !canInteract() && inPath(path),
        do: (): void => {
          statusUpdate("loopseastart", "Jumping gash into the sea");
          ascendInto(path, { moon: "platypus", permSkills: true });
          // sebastian can get stuck on the intro noncombat, so clear it here
          visitUrl("main.php");
          while (handlingChoice()) runChoice(1);
        },
      },
      {
        name: "sebastian",
        // Only in the path: run in aftercore, sebastian starts an aftercore sea quest instead
        ready: () => inPath(path),
        completed: () => canInteract() || seaceressDefeated(),
        do: (): void => {
          statusUpdate("loopseastart", "Starting `sebastian`");
          trackResults(results, () => external("sebastian"));
          // sebastian frees the king itself, so this is usually the only place to count turns
          results.turns = myTurncount();
          statusUpdate("loopseaend", "Done with `sebastian`");
        },
      },
      {
        name: "sea free king",
        ready: () => inPath(path) && seaceressDefeated(),
        completed: () => canInteract(),
        do: (): void => {
          results.turns = myTurncount();
          statusUpdate("loopseaking", `Freeing the sea king. That took ${results.turns} turns`);
          visitUrl("council.php");
          // Choice 1565 is the sea path council; its first option frees the king
          if (handlingChoice()) runChoice(1);
        },
      },
      hagnk,
      breakfast,
    ],
  },
};
