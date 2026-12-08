import { useState, useEffect, useRef } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { Check, ChevronDown, RotateCcw, Moon } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { usePersistedDisclosure } from '../../../hooks/usePersistedDisclosure';
import DayNightLabel from '../ui/DayNightLabel';
import type { Player, Role } from '../../../types';
import nightSheet from '../../../nightsheet.json';
import { ALL_ROLES } from '../../../utils/roleData';

const NIGHT_ORDER_DISCLOSURE_KEY = 'night-order-guide-expanded';

interface NightOrderWidgetProps {
  players: Player[];
  timeOfDay: 'night' | 'day';
  dayNumber: number;
  isLightModeActive: boolean;
  onToggleTimeOfDay?: () => void;
  checkedItems?: Record<string, boolean>;
  onSetCheckedItems?: Dispatch<SetStateAction<Record<string, boolean>>>;
  /** The effective script. Scopes the full night order and supplies custom/homebrew night numbers. */
  scriptRoles?: Role[];
  /** List every character in the script in night order, not just the ones in play. */
  fullNightOrder?: boolean;
  hermitOutsiders?: Role[];
}

interface NightOrderItem {
  type: 'info' | 'character';
  id: string; // unique ID for list rendering
  roleId: string;
  name: string;
  description?: string;
  team?: 'townsfolk' | 'outsider' | 'minion' | 'demon' | 'traveler';
  player?: Player;
  advancesTo?: 'day' | 'night';
}

export default function NightOrderWidget({
  players,
  timeOfDay,
  dayNumber,
  isLightModeActive,
  onToggleTimeOfDay,
  checkedItems: propCheckedItems,
  onSetCheckedItems,
  scriptRoles,
  fullNightOrder = false,
  hermitOutsiders = [],
}: NightOrderWidgetProps) {
  const { isExpanded, toggleExpanded } = usePersistedDisclosure(NIGHT_ORDER_DISCLOSURE_KEY, true);
  const [activeTab, setActiveTab] = useState<'first' | 'other'>(
    dayNumber === 1 && timeOfDay === 'night' ? 'first' : 'other'
  );
  
  // Track checkmarks by item ID
  const [localCheckedItems, setLocalCheckedItems] = useState<Record<string, boolean>>({});
  const checkedItems = propCheckedItems !== undefined ? propCheckedItems : localCheckedItems;
  const setCheckedItems = onSetCheckedItems !== undefined ? onSetCheckedItems : setLocalCheckedItems;

  const isFirstMount = useRef(true);
  const [shouldScrollToHeader, setShouldScrollToHeader] = useState(false);
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    setActiveTab(dayNumber === 1 && timeOfDay === 'night' ? 'first' : 'other');
  }, [dayNumber, timeOfDay]);

  useEffect(() => {
    if (!shouldScrollToHeader) return;
    const timeout = setTimeout(() => {
      document.getElementById('page-header-divider')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setShouldScrollToHeader(false);
    }, 100);
    return () => clearTimeout(timeout);
  }, [shouldScrollToHeader]);

  // Clear checks manually
  const handleReset = () => {
    setCheckedItems({});
  };

  const handleToggleCheck = (item: NightOrderItem) => {
    const advancesPhase = item.advancesTo && item.advancesTo !== timeOfDay && onToggleTimeOfDay;

    if (advancesPhase && item.advancesTo === 'day') {
      setCheckedItems({});
      onToggleTimeOfDay!();
      setShouldScrollToHeader(true);
      return;
    }

    setCheckedItems({
      ...checkedItems,
      [item.id]: advancesPhase ? true : !checkedItems[item.id],
    });

    if (advancesPhase) {
      onToggleTimeOfDay!();
    }
  };

  // Group in-play players by their role ID
  const playersByRole = new Map<string, Player[]>();
  players.forEach(p => {
    if (p.roleId) {
      const list = playersByRole.get(p.roleId) || [];
      list.push(p);
      playersByRole.set(p.roleId, list);
    }
  });

  const hermitPlayers = players.filter(p => p.roleId === 'hermit' || p.roleIds?.includes('hermit'));
  hermitOutsiders.forEach(role => {
    const assigned = playersByRole.get(role.id) || [];
    playersByRole.set(role.id, [...assigned, ...hermitPlayers.filter(p => !assigned.some(a => a.id === p.id))]);
  });

  const nightList = activeTab === 'first' ? nightSheet.firstNight : nightSheet.otherNight;

  // Build the list of active items for the night
  const items: NightOrderItem[] = [];

  nightList.forEach(id => {
    if (id === 'dusk') {
      if (activeTab === 'other') {
        items.push({
          type: 'info',
          id: 'dusk',
          roleId: 'dusk',
          name: 'Dusk',
          description: 'Storyteller: Announce that night falls. Everyone closes their eyes.',
          advancesTo: 'night',
        });
      }
      return;
    }
    if (id === 'dawn') {
      // The Savant acts by day, so it has no place in the official night order; this is the Storyteller's cue to prepare.
      const savantPlayers = playersByRole.get('savant') || [];
      const savantInScript = scriptRoles ? scriptRoles.some(r => r.id === 'savant') : true;
      if (savantPlayers.length > 0 || (fullNightOrder && savantInScript)) {
        const savantRole = ALL_ROLES.find(r => r.id === 'savant');
        const savantPrompt = (activeTab === 'first' ? savantRole?.firstNightReminder : savantRole?.otherNightReminder)
          || savantRole?.ability
          || 'Prepare the Savant\'s information for tomorrow.';
        if (savantPlayers.length === 0) {
          items.push({ type: 'character', id: 'savant', roleId: 'savant', name: 'Savant', description: savantPrompt, team: 'townsfolk' });
        } else {
          savantPlayers.forEach(player => {
            items.push({ type: 'character', id: `savant-${player.id}`, roleId: 'savant', name: 'Savant', description: savantPrompt, team: 'townsfolk', player });
          });
        }
      }
      items.push({
        type: 'info',
        id: 'dawn',
        roleId: 'dawn',
        name: 'Dawn',
        description: 'Storyteller: Announce that dawn has broken. Everyone opens their eyes.',
        advancesTo: 'day',
      });
      return;
    }
    if (id === 'minioninfo') {
      if (activeTab === 'first') {
        items.push({
          type: 'info',
          id: 'minioninfo',
          roleId: 'minioninfo',
          name: 'Minion Info',
          description: 'Storyteller: Wake all Minions. Show them who each other are and who the Demon is.',
        });
      }
      return;
    }
    if (id === 'demoninfo') {
      if (activeTab === 'first') {
        items.push({
          type: 'info',
          id: 'demoninfo',
          roleId: 'demoninfo',
          name: 'Demon Info',
          description: 'Storyteller: Wake the Demon. Show them who their Minions are, and 3 bluffs.',
        });
      }
      return;
    }

    // Check if the character is in play
    let matchedPlayers = playersByRole.get(id) || [];
    if (id === 'lilmonsta') {
      const extra = players.filter(p => p.isTheLilMonsta && p.roleId !== 'lilmonsta');
      matchedPlayers = [...matchedPlayers, ...extra];
    }
    if (id === 'lunatic') {
      const extra = players.filter(p => p.isTheLunatic && p.roleId !== 'lunatic');
      matchedPlayers = [...matchedPlayers, ...extra];
    }
    if (id === 'marionette') {
      const extra = players.filter(p => p.isTheMarionette && p.roleId !== 'marionette');
      matchedPlayers = [...matchedPlayers, ...extra];
    }
    // Out of play characters only appear in the full night order, and only if the script contains them.
    const isInScript = scriptRoles ? scriptRoles.some(r => r.id === id) : true;
    if (matchedPlayers.length === 0 && !(fullNightOrder && isInScript)) return;

    const roleDetails = ALL_ROLES.find(r => r.id === id);
    const reminder = activeTab === 'first'
      ? roleDetails?.firstNightReminder
      : roleDetails?.otherNightReminder;
    const description = reminder || roleDetails?.ability || 'Wake player and resolve ability.';
    const team = (roleDetails?.team as 'townsfolk' | 'outsider' | 'minion' | 'demon' | 'traveler') || 'townsfolk';

    if (matchedPlayers.length === 0) {
      items.push({
        type: 'character',
        id,
        roleId: id,
        name: roleDetails?.name || id,
        description,
        team,
      });
      return;
    }

    matchedPlayers.forEach(player => {
      items.push({
        type: 'character',
        id: `${id}-${player.id}`,
        roleId: id,
        name: roleDetails?.name || player.roleId || id,
        description,
        team,
        player,
      });
    });
  });

  // Append custom characters (not in nightsheet.json) after the official order, sorted by their own night number.
  if (scriptRoles && scriptRoles.length > 0) {
    const customActors: { role: Role; player?: Player; order: number }[] = [];
    const actingRoleIds = new Set<string>();
    players.forEach(player => {
      if (!player.roleId || nightList.includes(player.roleId)) return;
      const role = scriptRoles.find(r => r.id === player.roleId);
      if (!role) return;
      const order = activeTab === 'first' ? role.firstNight : role.otherNight;
      if (order === undefined) return;
      actingRoleIds.add(role.id);
      customActors.push({ role, player, order });
    });
    hermitOutsiders.forEach(role => {
      if (nightList.includes(role.id)) return;
      const order = activeTab === 'first' ? role.firstNight : role.otherNight;
      if (order === undefined) return;
      actingRoleIds.add(role.id);
      hermitPlayers.forEach(player => {
        if (!customActors.some(actor => actor.role.id === role.id && actor.player?.id === player.id)) {
          customActors.push({ role, player, order });
        }
      });
    });

    if (fullNightOrder) {
      scriptRoles.forEach(role => {
        if (nightList.includes(role.id) || actingRoleIds.has(role.id)) return;
        const order = activeTab === 'first' ? role.firstNight : role.otherNight;
        if (order === undefined) return;
        customActors.push({ role, order });
      });
    }

    customActors.sort((a, b) => a.order - b.order);

    const customItems: NightOrderItem[] = customActors.map(({ role, player }) => {
      const reminder = activeTab === 'first' ? role.firstNightReminder : role.otherNightReminder;
      return {
        type: 'character',
        id: player ? `${role.id}-${player.id}` : role.id,
        roleId: role.id,
        name: role.name,
        description: reminder || role.ability || 'Wake player and resolve ability.',
        team: role.team,
        player,
      };
    });

    if (customItems.length > 0) {
      const dawnIdx = items.findIndex(it => it.roleId === 'dawn');
      if (dawnIdx >= 0) items.splice(dawnIdx, 0, ...customItems);
      else items.push(...customItems);
    }
  }

  const getCharacterColorClass = (item: NightOrderItem, isLight: boolean) => {
    if (item.type === 'info') {
      return isLight ? 'text-gray-600' : 'text-white';
    }
    switch (item.team) {
      case 'townsfolk':
        return isLight ? 'text-blue-700' : 'text-blue-400';
      case 'outsider':
        return isLight ? 'text-emerald-700' : 'text-emerald-400';
      case 'minion':
        return isLight ? 'text-red-600' : 'text-rose-400';
      case 'demon':
        return isLight ? 'text-red-800' : 'text-red-400';
      case 'traveler':
        return isLight ? 'text-purple-700' : 'text-purple-400';
      default:
        return isLight ? 'text-gray-900' : 'text-[#f4e4bc]';
    }
  };

  return (
    <div
      id="night-order-widget"
      className={cn(
        "rounded-xl border p-4 space-y-4 shadow-lg transition-all duration-300 w-full",
        isLightModeActive
          ? "bg-[#faf9f5] border-gray-250 text-clocktower-night shadow-gray-200/50"
          : "bg-[#141416] border-[#27272a] text-[#f4e4bc] shadow-black/45"
      )}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 pb-3 border-b border-dashed border-gray-300 dark:border-gray-800">
        <div className="min-w-0">
          <h3>
            <button
              type="button"
              onClick={toggleExpanded}
              aria-expanded={isExpanded}
              aria-controls="night-order-items"
              aria-label="Night Order Guide"
              className="flex items-center gap-2 text-left"
            >
              <Moon className="w-5 h-5 text-amber-500" />
              <span className="font-display text-base font-bold tracking-wider uppercase">Night Order Guide</span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-gray-500 transition-transform duration-200",
                  isExpanded && "rotate-180"
                )}
              />
            </button>
          </h3>
          <p className="text-[11px] text-gray-500 font-medium">
            {fullNightOrder
              ? 'Displaying all characters on the script'
              : 'Currently active characters in wake-up sequence'}
          </p>
        </div>

        {/* Controls */}
        <div className="grid w-full grid-cols-[1fr_auto] gap-2 sm:flex sm:w-auto sm:items-center sm:self-auto">
          <div
            className={cn(
              "whitespace-nowrap flex items-center gap-1 px-2.5 py-2.5 rounded-md text-xs font-semibold border select-none min-w-[68px] justify-center",
              timeOfDay === 'day'
                ? "bg-white border-[#d4d4d8] text-[#3f3f46]"
                : "bg-[#1f1f23]/80 border-[#27272a] text-[#a1a1aa]"
            )}
          >
            <DayNightLabel timeOfDay={timeOfDay} dayNumber={dayNumber} />
          </div>

          {/* Tabs */}
          <div className="col-span-2 row-start-1 flex bg-gray-200 dark:bg-gray-900 rounded-lg p-0.5 text-sm font-semibold">
            <button
              onClick={() => setActiveTab('first')}
              className={cn(
                "flex-1 whitespace-nowrap px-2.5 py-1.5 rounded-md transition-all sm:flex-none",
                activeTab === 'first'
                  ? "bg-clocktower-blood text-white shadow-sm"
                  : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
              )}
            >
              First night
            </button>
            <button
              onClick={() => setActiveTab('other')}
              className={cn(
                "flex-1 whitespace-nowrap px-2.5 py-1.5 rounded-md transition-all sm:flex-none",
                activeTab === 'other'
                  ? "bg-clocktower-blood text-white shadow-sm"
                  : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
              )}
            >
              Other nights
            </button>
          </div>

          {/* Reset */}
          <button
            onClick={handleReset}
            title="Reset checklist"
            className="p-1.5 rounded-lg border border-gray-300 dark:border-gray-800 hover:bg-gray-200 dark:hover:bg-gray-900 transition-colors text-gray-500"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isExpanded && <div id="night-order-items" className="space-y-2">
        {items.length === 0 ? (
          <div className="text-center py-6 text-xs text-gray-500 italic">
            No active characters wake up tonight.
          </div>
        ) : (
          items.map((item) => {
            const isChecked = checkedItems[item.id] || false;
            const isDead = item.player?.isDead;
            const isOutOfPlay = item.type === 'character' && !item.player;

            return (
              <div
                key={item.id}
                onClick={() => handleToggleCheck(item)}
                className={cn(
                  "flex items-start gap-3 p-2.5 rounded-lg border transition-all select-none cursor-pointer",
                  isChecked
                    ? "bg-emerald-500/5 border-emerald-500/30 opacity-60"
                    : isDead
                      ? "bg-gray-200/40 dark:bg-gray-900/10 border-gray-300 dark:border-gray-800/80 opacity-50"
                      : isLightModeActive
                        ? "bg-white border-gray-200 hover:border-gray-300"
                        : "bg-[#1c1c1e] border-[#2c2c2e] hover:border-[#3c3c3e]"
                )}
              >
                <div
                  className={cn(
                    "w-5 h-5 rounded border flex items-center justify-center transition-colors flex-shrink-0 mt-0.5",
                    isChecked
                      ? "bg-emerald-500 border-emerald-500 text-white"
                      : "border-gray-400 dark:border-gray-600"
                  )}
                >
                  {isChecked && <Check className="w-3.5 h-3.5 stroke-[3px]" />}
                </div>

                {/* Role and Player info */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span
                        className={cn(
                          "font-bold font-serif text-sm",
                          getCharacterColorClass(item, isLightModeActive),
                          isChecked && "line-through text-gray-500"
                        )}
                      >
                        {item.name}
                      </span>

                      {/* Status Badges */}
                      {isOutOfPlay && (
                        <span className="text-[9px] bg-gray-600/20 text-gray-400 border border-gray-600/30 px-1 rounded font-bold uppercase tracking-wide">
                          Not in play
                        </span>
                      )}

                      {isDead && (
                        <span className="text-[9px] bg-gray-600/20 text-gray-400 border border-gray-600/30 px-1 rounded font-bold uppercase tracking-wide">
                          Dead
                        </span>
                      )}

                      {item.player?.isTheDrunk && (
                        <span className="text-[9px] bg-amber-500/10 text-amber-500 border border-amber-500/30 px-1 rounded font-bold uppercase tracking-wide">
                          Drunk
                        </span>
                      )}
                      {item.player?.isTheMarionette && (
                        <span className="text-[9px] bg-amber-500/10 text-amber-500 border border-amber-500/30 px-1 rounded font-bold uppercase tracking-wide">
                          Marionette
                        </span>
                      )}
                      {item.player?.isTheLunatic && (
                        <span className="text-[9px] bg-amber-500/10 text-amber-500 border border-amber-500/30 px-1 rounded font-bold uppercase tracking-wide">
                          Lunatic
                        </span>
                      )}
                      {item.player?.isDrunkOrPoisoned && (
                        <span className="text-[9px] bg-purple-500/10 text-purple-400 border border-purple-500/30 px-1 rounded font-bold uppercase tracking-wide">
                          Poisoned
                        </span>
                      )}
                    </div>

                    {/* Player name */}
                    {item.player && (
                      <span className={cn(
                        "text-xs font-medium ml-auto",
                        isLightModeActive ? "text-gray-600" : "text-gray-400"
                      )}>
                        {item.player.name}
                      </span>
                    )}
                  </div>

                  {/* Description / Reminder */}
                  {item.description && (
                    <p
                      className={cn(
                        "text-xs mt-1 leading-relaxed",
                        isChecked
                          ? "text-gray-500"
                          : (isLightModeActive ? "text-gray-600" : "text-gray-300")
                      )}
                    >
                      {item.description.replace(/:reminder:/g, '').trim()}
                    </p>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>}
    </div>
  );
}
