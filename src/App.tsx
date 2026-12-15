import React, { useState } from 'react';
import { GameScreen, CaseData, DifficultyLevel, ShopItem, UserProfile, CustomItemPrices } from './types';
import { CASES_LIST } from './data/casesData';
import { DETECTIVE_CHARACTERS, DetectiveCharacter } from './data/charactersData';
import { SHOP_ITEMS } from './data/shopData';
import { CharacterSelectModal } from './components/CharacterSelectModal';
import { DetectiveShopModal } from './components/DetectiveShopModal';
import { ForensicsLabModal } from './components/ForensicsLabModal';
import { TopNav } from './components/TopNav';
import { TitleScreen } from './components/TitleScreen';
import { CrimeSceneView } from './components/CrimeSceneView';
import { EvidenceNotebook } from './components/EvidenceNotebook';
import { SuspectsDossier } from './components/SuspectsDossier';
import { InterrogationRoom } from './components/InterrogationRoom';
import {
  INITIAL_OPEN_WORLD_STATE,
  OpenWorldSessionState,
  OpenWorldView,
} from './components/OpenWorldView';
import { CityLocationView } from './components/CityLocationView';
import { RacingTrackView } from './components/RacingTrackView';
import { WorldLandmark } from './three/openWorldBuilder';
import { BlenderCarBundle } from './three/blenderBridge';
import { RealTimePuzzleModal } from './components/RealTimePuzzleModal';
import { DeductionClimaxModal } from './components/DeductionClimaxModal';
import { EvidenceCustomizerModal } from './components/EvidenceCustomizerModal';
import { GadgetToolbar } from './components/GadgetToolbar';
import { ConanSoundtrackPlayer } from './components/ConanSoundtrackPlayer';
import { MusicManagerModal } from './components/MusicManagerModal';
import { HintModal } from './components/HintModal';
import { UserProfileModal } from './components/UserProfileModal';
import { AdminControlPanelModal } from './components/AdminControlPanelModal';
import { SettingsModal } from './components/SettingsModal';
import { conanAudio } from './audio/conanSoundEngine';
import { Trophy, ArrowRight, RotateCcw } from 'lucide-react';
import { LeaderboardEntry, syncPlayerToServerLeaderboard } from './data/leaderboardServer';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<GameScreen>('TITLE');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('EASY');
  const [selectedCharacter, setSelectedCharacter] = useState<DetectiveCharacter>(DETECTIVE_CHARACTERS[0]);
  const [isCharacterSelectModalOpen, setIsCharacterSelectModalOpen] = useState<boolean>(false);
  const [currentCaseIndex, setCurrentCaseIndex] = useState<number>(0);

  // Settings Modal State
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);

  // User Profile Account Data (localStorage persisted)
  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    const saved = localStorage.getItem('user_account_profile');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // Fallback default
      }
    }
    return {
      username: 'Thám Tử Beika',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
      rankTitle: 'Thám Tử Tập Sự',
      casesSolvedCount: 0,
      totalCoinsEarned: 200,
      joinedDate: '2026-11-03',
      isAdmin: false,
    };
  });

  const handleUpdateProfile = (updatedPartial: Partial<UserProfile>) => {
    setUserProfile(prev => {
      const next = { ...prev, ...updatedPartial };
      localStorage.setItem('user_account_profile', JSON.stringify(next));
      return next;
    });
  };

  // Custom Admin Prices & Item Bonus Times state (localStorage persisted)
  const [customPrices, setCustomPrices] = useState<CustomItemPrices>(() => {
    const saved = localStorage.getItem('custom_item_prices');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // Fallback default
      }
    }
    return { shopItems: {}, characters: {}, itemBonusValues: {} };
  });

  const handleUpdateCustomPriceItem = (itemId: string, price: number) => {
    setCustomPrices(prev => {
      const next = {
        ...prev,
        shopItems: { ...prev.shopItems, [itemId]: price },
      };
      localStorage.setItem('custom_item_prices', JSON.stringify(next));
      return next;
    });
  };

  const handleUpdateCustomPriceCharacter = (charId: string, price: number) => {
    setCustomPrices(prev => {
      const next = {
        ...prev,
        characters: { ...prev.characters, [charId]: price },
      };
      localStorage.setItem('custom_item_prices', JSON.stringify(next));
      return next;
    });
  };

  const handleUpdateCustomItemBonusValue = (itemId: string, bonusValue: number) => {
    setCustomPrices(prev => {
      const next = {
        ...prev,
        itemBonusValues: { ...(prev.itemBonusValues || {}), [itemId]: bonusValue },
      };
      localStorage.setItem('custom_item_prices', JSON.stringify(next));
      return next;
    });
  };

  const handleUpdateDefusalManualTimeLimit = (timeSeconds: number) => {
    setCustomPrices(prev => {
      const next = {
        ...prev,
        defusalManualTimeLimit: timeSeconds,
      };
      localStorage.setItem('custom_item_prices', JSON.stringify(next));
      return next;
    });
  };

  const handleUpdateGameMasterConfig = (partialConfig: Partial<CustomItemPrices>) => {
    setCustomPrices(prev => {
      const next = { ...prev, ...partialConfig };
      localStorage.setItem('custom_item_prices', JSON.stringify(next));
      return next;
    });
  };

  const handleAdminMasterCheatAll = () => {
    // 1. Free all shop items
    const freeShopItems: Record<string, number> = {};
    SHOP_ITEMS.forEach(item => { freeShopItems[item.id] = 0; });

    // 2. Free all characters
    const freeCharacters: Record<string, number> = {};
    DETECTIVE_CHARACTERS.forEach(char => { freeCharacters[char.id] = 0; });

    // 3. Unlock all characters & items
    const allCharIds = DETECTIVE_CHARACTERS.map(c => c.id);
    const allItemIds = SHOP_ITEMS.map(i => i.id);
    setUnlockedCharacterIds(allCharIds);
    setPurchasedItemIds(allItemIds);
    localStorage.setItem('unlocked_characters', JSON.stringify(allCharIds));
    localStorage.setItem('purchased_items', JSON.stringify(allItemIds));

    // 4. Max coins 999,999
    setConanCoins(999999);
    localStorage.setItem('conan_coins', '999999');

    // 5. Update custom prices & configs
    const masterPrices: CustomItemPrices = {
      shopItems: freeShopItems,
      characters: freeCharacters,
      itemBonusValues: customPrices.itemBonusValues,
      defusalManualTimeLimit: 0, // Unlimited
      gameTimeMultiplier: 2.0,
      maxHintsOverride: 99,
      penaltyTimeOverride: 3,
    };
    setCustomPrices(masterPrices);
    localStorage.setItem('custom_item_prices', JSON.stringify(masterPrices));
    conanAudio.playEpiphany();
  };

  const handleResetToDefaultPrices = () => {
    const emptyPrices = { shopItems: {}, characters: {}, itemBonusValues: {}, defusalManualTimeLimit: 10, gameTimeMultiplier: 1.0, maxHintsOverride: 3, penaltyTimeOverride: undefined };
    setCustomPrices(emptyPrices);
    localStorage.setItem('custom_item_prices', JSON.stringify(emptyPrices));
  };

  // Profile & Admin Control Panel Modals
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const [isAdminControlPanelOpen, setIsAdminControlPanelOpen] = useState<boolean>(false);

  // Conan Coins & Character Unlocks state (localStorage persisted)
  const [conanCoins, setConanCoins] = useState<number>(() => {
    const saved = localStorage.getItem('conan_coins');
    return saved !== null ? parseInt(saved, 10) : 200;
  });

  const [unlockedCharacterIds, setUnlockedCharacterIds] = useState<string[]>(() => {
    const saved = localStorage.getItem('unlocked_characters');
    return saved ? JSON.parse(saved) : ['CHAR_CONAN'];
  });

  const handleUnlockCharacter = (char: DetectiveCharacter, overridePrice?: number) => {
    const effectivePrice = overridePrice !== undefined ? overridePrice : (customPrices.characters[char.id] ?? char.price);
    if (conanCoins >= effectivePrice && !unlockedCharacterIds.includes(char.id)) {
      const newCoins = conanCoins - effectivePrice;
      const newUnlocked = [...unlockedCharacterIds, char.id];
      setConanCoins(newCoins);
      setUnlockedCharacterIds(newUnlocked);
      localStorage.setItem('conan_coins', newCoins.toString());
      localStorage.setItem('unlocked_characters', JSON.stringify(newUnlocked));
      setSelectedCharacter(char);
      conanAudio.playEpiphany();
    }
  };

  const handleUnlockAllCharacters = () => {
    const allIds = DETECTIVE_CHARACTERS.map(c => c.id);
    setUnlockedCharacterIds(allIds);
    localStorage.setItem('unlocked_characters', JSON.stringify(allIds));
    conanAudio.playEpiphany();
  };

  // Detective Shop & Forensics Lab State
  const [purchasedItemIds, setPurchasedItemIds] = useState<string[]>(() => {
    const saved = localStorage.getItem('purchased_items');
    return saved ? JSON.parse(saved) : ['ITEM_WIRE_CUTTER_BASIC'];
  });

  const [equippedItemsMap, setEquippedItemsMap] = useState<Record<string, string[]>>(() => {
    const saved = localStorage.getItem('equipped_items_map');
    return saved ? JSON.parse(saved) : { CHAR_CONAN: ['ITEM_WIRE_CUTTER_BASIC'] };
  });

  const [analyzedSampleIds, setAnalyzedSampleIds] = useState<string[]>(() => {
    const saved = localStorage.getItem('analyzed_samples');
    return saved ? JSON.parse(saved) : [];
  });

  const [isShopModalOpen, setIsShopModalOpen] = useState<boolean>(false);
  const [isForensicsLabOpen, setIsForensicsLabOpen] = useState<boolean>(false);

  const handleBuyItem = (item: ShopItem, overridePrice?: number) => {
    const effectivePrice = overridePrice !== undefined ? overridePrice : (customPrices.shopItems[item.id] ?? item.price);
    if (conanCoins >= effectivePrice && !purchasedItemIds.includes(item.id)) {
      const newCoins = conanCoins - effectivePrice;
      const newPurchased = [...purchasedItemIds, item.id];
      setConanCoins(newCoins);
      setPurchasedItemIds(newPurchased);
      localStorage.setItem('conan_coins', newCoins.toString());
      localStorage.setItem('purchased_items', JSON.stringify(newPurchased));

      // Auto equip to selected character
      handleEquipItem(selectedCharacter.id, item.id);
    }
  };

  const handleUnlockAllItems = () => {
    const allItemIds = SHOP_ITEMS.map(i => i.id);
    setPurchasedItemIds(allItemIds);
    localStorage.setItem('purchased_items', JSON.stringify(allItemIds));
    conanAudio.playEpiphany();
  };

  const handleEquipItem = (characterId: string, itemId: string) => {
    setEquippedItemsMap(prev => {
      const current = prev[characterId] || [];
      if (!current.includes(itemId)) {
        const next = { ...prev, [characterId]: [...current, itemId] };
        localStorage.setItem('equipped_items_map', JSON.stringify(next));
        return next;
      }
      return prev;
    });
  };

  const handleUnequipItem = (characterId: string, itemId: string) => {
    setEquippedItemsMap(prev => {
      const current = prev[characterId] || [];
      const next = { ...prev, [characterId]: current.filter(id => id !== itemId) };
      localStorage.setItem('equipped_items_map', JSON.stringify(next));
      return next;
    });
  };

  const handleAnalyzeSample = (evidenceId: string) => {
    if (!analyzedSampleIds.includes(evidenceId)) {
      const next = [...analyzedSampleIds, evidenceId];
      setAnalyzedSampleIds(next);
      localStorage.setItem('analyzed_samples', JSON.stringify(next));
    }
  };

  // APTX-4869 Transformation State (80s = 1 min 20s)
  const [aptxTimeLeft, setAptxTimeLeft] = useState<number>(0);
  const isTransformedToKudo = aptxTimeLeft > 0;

  React.useEffect(() => {
    if (aptxTimeLeft <= 0) return;
    const timer = setInterval(() => {
      setAptxTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          conanAudio.playDramaticShock();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [aptxTimeLeft]);

  const handleUseAptxAntidote = () => {
    setAptxTimeLeft(80); // 80 seconds = 1m20s
    conanAudio.playEpiphany();
  };

  // Active playing character (If transformed via APTX, switch Conan -> Kudo Shinichi)
  const activePlayingCharacter = React.useMemo(() => {
    if (isTransformedToKudo && selectedCharacter.id === 'CHAR_CONAN') {
      const shinichiChar = DETECTIVE_CHARACTERS.find(c => c.id === 'CHAR_SHINICHI');
      return shinichiChar || selectedCharacter;
    }
    return selectedCharacter;
  }, [isTransformedToKudo, selectedCharacter]);

  // Calculate equipped bonus time for current character (respecting custom item bonus values)
  const equippedItemsBonusTime = React.useMemo(() => {
    const charItemIds = equippedItemsMap[activePlayingCharacter.id] || [];
    return charItemIds.reduce((sum, itemId) => {
      const shopItem = SHOP_ITEMS.find(i => i.id === itemId);
      if (shopItem && shopItem.bonusType === 'BOMB_TIME') {
        const customBonus = customPrices.itemBonusValues?.[itemId];
        const effectiveBonus = customBonus !== undefined ? customBonus : shopItem.bonusValue;
        return sum + effectiveBonus;
      }
      return sum;
    }, 0);
  }, [equippedItemsMap, activePlayingCharacter.id, customPrices.itemBonusValues]);

  const [cases, setCases] = useState<CaseData[]>(CASES_LIST);
  const [activeInterrogationSuspectId, setActiveInterrogationSuspectId] = useState<string>('SUSPECT_TATSUMI');

  // Custom evidence counts per case state
  const [customEvidenceCounts, setCustomEvidenceCounts] = useState<Record<string, number>>({});
  const [isEvidenceCustomizerOpen, setIsEvidenceCustomizerOpen] = useState<boolean>(false);

  // Hint System (3 hints max per case)
  const [hintsRemaining, setHintsRemaining] = useState<number>(3);
  const [revealedHintLevels, setRevealedHintLevels] = useState<number>(0);
  const [isHintModalOpen, setIsHintModalOpen] = useState<boolean>(false);

  // Modals, Open World & Gadget toggles
  const [activeMapLocationId, setActiveMapLocationId] = useState<string>('LOC_POIROT');
  const [openWorldState, setOpenWorldState] = useState<OpenWorldSessionState>(INITIAL_OPEN_WORLD_STATE);
  const [blenderCar, setBlenderCar] = useState<BlenderCarBundle | null>(null);
  const [racingReturnScreen, setRacingReturnScreen] = useState<'TITLE' | 'OPEN_WORLD'>('TITLE');
  const [detectiveEnergy, setDetectiveEnergy] = useState<number>(() => {
    const saved = localStorage.getItem('detective_energy');
    const parsed = saved !== null ? parseInt(saved, 10) : 75;
    return Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 75;
  });
  const [isPuzzleOpen, setIsPuzzleOpen] = useState<boolean>(false);
  const [isDeductionOpen, setIsDeductionOpen] = useState<boolean>(false);
  const [isMusicManagerOpen, setIsMusicManagerOpen] = useState<boolean>(false);
  const [isCaseSolvedModal, setIsCaseSolvedModal] = useState<boolean>(false);
  const [activeGlassesMode, setActiveGlassesMode] = useState<boolean>(false);
  const [isPixelBWMode, setIsPixelBWMode] = useState<boolean>(false);

  // Global Detective Leaderboard (localStorage simulated server synced with player progress)
  const [leaderboardEntries, setLeaderboardEntries] = useState<LeaderboardEntry[]>(() =>
    syncPlayerToServerLeaderboard(userProfile, activePlayingCharacter)
  );

  React.useEffect(() => {
    setLeaderboardEntries(syncPlayerToServerLeaderboard(userProfile, activePlayingCharacter));
  }, [userProfile, activePlayingCharacter]);

  const handleRefreshLeaderboard = () => {
    setLeaderboardEntries(syncPlayerToServerLeaderboard(userProfile, activePlayingCharacter));
  };

  const rawActiveCase = cases[currentCaseIndex];

  // Dynamically derive active case with customized evidence count
  const activeCase = React.useMemo(() => {
    const customLimit = customEvidenceCounts[rawActiveCase.id] ?? rawActiveCase.evidence.length;
    if (customLimit >= rawActiveCase.evidence.length) {
      return rawActiveCase;
    }
    // Key evidence items prioritized first
    const sortedEv = [...rawActiveCase.evidence].sort((a, b) => (b.isKeyEvidence ? 1 : 0) - (a.isKeyEvidence ? 1 : 0));
    const activeEv = sortedEv.slice(0, customLimit);
    const activeEvIds = new Set(activeEv.map(e => e.id));

    const filteredHotspots = rawActiveCase.hotspots.map(h => {
      if (h.evidenceIdGranted && !activeEvIds.has(h.evidenceIdGranted)) {
        return {
          ...h,
          description: `${h.description} [Chế độ tùy chỉnh: Vị trí này không có vật chứng trong số ${customLimit} vật chứng đã chọn]`,
          evidenceIdGranted: undefined,
        };
      }
      return h;
    });

    return {
      ...rawActiveCase,
      evidence: activeEv,
      hotspots: filteredHotspots,
    };
  }, [rawActiveCase, customEvidenceCounts]);

  const handleUpdateCustomCount = (caseId: string, newCount: number) => {
    setCustomEvidenceCounts(prev => ({
      ...prev,
      [caseId]: newCount,
    }));
  };

  // Collect evidence handler
  const handleCollectEvidence = (evidenceId: string) => {
    setCases(prevCases => {
      const newCases = [...prevCases];
      const caseItem = { ...newCases[currentCaseIndex] };
      caseItem.evidence = caseItem.evidence.map(ev => {
        if (ev.id === evidenceId) {
          return { ...ev, collected: true };
        }
        return ev;
      });
      newCases[currentCaseIndex] = caseItem;
      return newCases;
    });
  };

  const collectedEvidenceCount = activeCase.evidence.filter(e => e.collected).length;
  const canDeduce = collectedEvidenceCount >= 3;

  // Interrogation routing
  const handleStartInterrogation = (suspectId: string) => {
    setActiveInterrogationSuspectId(suspectId);
    setCurrentScreen('INTERROGATION');
  };

  const activeSuspect = activeCase.suspects.find(s => s.id === activeInterrogationSuspectId) || activeCase.suspects[0];

  // Enter building / venue physically from Beika Open World
  const handleEnterWorldLandmark = (landmark: WorldLandmark) => {
    setActiveMapLocationId(landmark.id);
    conanAudio.playClueFound();
    if (landmark.actionType === 'CRIME_SCENE') {
      setCurrentScreen('CRIME_SCENE');
    } else if (landmark.actionType === 'RACING') {
      setRacingReturnScreen('OPEN_WORLD');
      setCurrentScreen('RACING');
    } else if (landmark.actionType === 'GARAGE') {
      setRacingReturnScreen('OPEN_WORLD');
      setCurrentScreen('GARAGE');
    } else {
      setCurrentScreen('CITY_LOCATION');
    }
  };

  // Reward coins & energy when talking to Beika NPCs
  const handleNpcReward = (coinsGain: number, energyGain: number) => {
    if (coinsGain > 0) {
      setConanCoins((prev) => {
        const nextCoins = prev + coinsGain;
        localStorage.setItem('conan_coins', nextCoins.toString());
        return nextCoins;
      });
    }
    if (energyGain > 0) {
      setDetectiveEnergy((prev) => {
        const nextEnergy = Math.min(100, prev + energyGain);
        localStorage.setItem('detective_energy', nextEnergy.toString());
        return nextEnergy;
      });
    }
  };

  // Dining at Café Poirot or Quán Sushi Beika Iroha
  const handleEatMeal = (cost: number, energyGain: number): boolean => {
    if (cost > conanCoins) return false;
    if (cost > 0) {
      setConanCoins((prev) => {
        const nextCoins = Math.max(0, prev - cost);
        localStorage.setItem('conan_coins', nextCoins.toString());
        return nextCoins;
      });
    }
    setDetectiveEnergy((prev) => {
      const nextEnergy = Math.min(100, prev + energyGain);
      localStorage.setItem('detective_energy', nextEnergy.toString());
      return nextEnergy;
    });
    return true;
  };

  // Puzzle success
  const handlePuzzleSuccess = () => {
    setIsPuzzleOpen(false);
    const evGranted = activeCase.realTimePuzzle?.evidenceIdGranted ||
      (activeCase.id === 'CASE_01_LOCKED_ROOM' ? 'EVD_HIDDEN_SAFE_DOCS' :
       activeCase.id === 'CASE_02_CLOCK_TOWER' ? 'EVD_BOMB_CIRCUIT' : 'EVD_REMOTE_FUSE');
    handleCollectEvidence(evGranted);
  };

  // Hint handler
  const handleUseHint = () => {
    if (hintsRemaining <= 0) return;
    setHintsRemaining(prev => Math.max(0, prev - 1));
    setRevealedHintLevels(prev => Math.min(3, prev + 1));
  };

  // Case solved handler
  const handleCaseSolved = () => {
    setIsDeductionOpen(false);
    setIsCaseSolvedModal(true);

    // Award +100 Conan coins on case completion
    setConanCoins(prev => {
      const nextCoins = prev + 100;
      localStorage.setItem('conan_coins', nextCoins.toString());
      return nextCoins;
    });

    // Update user profile stats
    setUserProfile(prev => {
      const newSolvedCount = (prev.casesSolvedCount || 0) + 1;
      const newTotalEarned = (prev.totalCoinsEarned || 0) + 100;
      let rank = prev.rankTitle;
      if (newSolvedCount >= 10) rank = 'Đại Thám Tử Lừng Danh';
      else if (newSolvedCount >= 5) rank = 'Thám Tử Cao Cấp';
      else if (newSolvedCount >= 2) rank = 'Thám Tử Chính Thức';

      const nextProf = {
        ...prev,
        casesSolvedCount: newSolvedCount,
        totalCoinsEarned: newTotalEarned,
        rankTitle: rank,
      };
      localStorage.setItem('user_account_profile', JSON.stringify(nextProf));
      return nextProf;
    });

    conanAudio.playEpiphany();
  };

  const handleNextCase = () => {
    setIsCaseSolvedModal(false);
    setHintsRemaining(3);
    setRevealedHintLevels(0);
    if (currentCaseIndex < cases.length - 1) {
      setCurrentCaseIndex(prev => prev + 1);
      setCurrentScreen('CRIME_SCENE');
      conanAudio.playBgm('THEME');
    } else {
      setCurrentCaseIndex(0);
      setCurrentScreen('TITLE');
    }
  };

  return (
    <div
      className={`min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none ${
        currentScreen === 'OPEN_WORLD' ? '' : 'pb-28 lg:pb-16'
      }`}
    >
      {/* Top Navigation */}
      <TopNav
        currentScreen={currentScreen}
        setScreen={(screen) => {
          if (screen === 'RACING' || screen === 'GARAGE') {
            setRacingReturnScreen(currentScreen === 'OPEN_WORLD' ? 'OPEN_WORLD' : 'TITLE');
          }
          setCurrentScreen(screen);
        }}
        evidenceCount={collectedEvidenceCount}
        totalEvidence={activeCase.evidence.length}
        hintsRemaining={hintsRemaining}
        selectedCharacter={activePlayingCharacter}
        conanCoins={conanCoins}
        userProfile={userProfile}
        onOpenCharacterSelectModal={() => setIsCharacterSelectModalOpen(true)}
        onOpenShopModal={() => setIsShopModalOpen(true)}
        onOpenForensicsLab={() => setIsForensicsLabOpen(true)}
        onOpenDeduction={() => setIsDeductionOpen(true)}
        onOpenMusicManager={() => setIsMusicManagerOpen(true)}
        onOpenCustomizerModal={() => setIsEvidenceCustomizerOpen(true)}
        onOpenHintModal={() => setIsHintModalOpen(true)}
        onOpenProfileModal={() => setIsProfileModalOpen(true)}
        onOpenAdminPanel={() => setIsAdminControlPanelOpen(true)}
        onOpenSettingsModal={() => setIsSettingsModalOpen(true)}
        canDeduce={canDeduce}
        isPixelBWMode={isPixelBWMode}
      />

      {/* Main Screen Router */}
      <main className="flex-1">
        {currentScreen === 'TITLE' && (
          <TitleScreen
            cases={cases}
            selectedCase={activeCase}
            selectedCharacter={activePlayingCharacter}
            onOpenCharacterSelectModal={() => setIsCharacterSelectModalOpen(true)}
            onSelectCase={(c) => {
              const idx = cases.findIndex(item => item.id === c.id);
              if (idx !== -1) {
                setCurrentCaseIndex(idx);
                setHintsRemaining(3);
                setRevealedHintLevels(0);
              }
            }}
            onStartGame={() => setCurrentScreen('CRIME_SCENE')}
            onOpenMusicManager={() => setIsMusicManagerOpen(true)}
            difficulty={difficulty}
            onSelectDifficulty={setDifficulty}
            isPixelBWMode={isPixelBWMode}
            customEvidenceCounts={customEvidenceCounts}
            onUpdateCustomCount={handleUpdateCustomCount}
            onOpenCustomizerModal={() => setIsEvidenceCustomizerOpen(true)}
            leaderboardEntries={leaderboardEntries}
            onRefreshLeaderboard={handleRefreshLeaderboard}
            onOpenWorld={() => setCurrentScreen('OPEN_WORLD')}
            onOpenGarage={() => {
              setRacingReturnScreen('TITLE');
              setCurrentScreen('GARAGE');
            }}
            onOpenRacing={() => {
              setRacingReturnScreen('TITLE');
              setCurrentScreen('RACING');
            }}
          />
        )}

        {currentScreen === 'CRIME_SCENE' && (
          <CrimeSceneView
            currentCase={activeCase}
            characterId={activePlayingCharacter.id}
            hotspots={activeCase.hotspots}
            evidenceList={activeCase.evidence}
            activeGlassesMode={activeGlassesMode}
            onCollectEvidence={handleCollectEvidence}
            onOpenPuzzle={() => setIsPuzzleOpen(true)}
            isPixelBWMode={isPixelBWMode}
          />
        )}

        {currentScreen === 'EVIDENCE' && (
          <EvidenceNotebook
            evidenceList={activeCase.evidence}
            suspects={activeCase.suspects}
            difficulty={difficulty}
            onNavigateToInterrogation={handleStartInterrogation}
          />
        )}

        {currentScreen === 'SUSPECTS' && (
          <SuspectsDossier
            suspects={activeCase.suspects}
            difficulty={difficulty}
            onStartInterrogation={handleStartInterrogation}
          />
        )}

        {currentScreen === 'INTERROGATION' && (
          <InterrogationRoom
            suspect={activeSuspect}
            evidenceList={activeCase.evidence}
            difficulty={difficulty}
            onBack={() => setCurrentScreen('SUSPECTS')}
            onSolveCasePrompt={() => setIsDeductionOpen(true)}
            isPixelBWMode={isPixelBWMode}
          />
        )}

        {currentScreen === 'OPEN_WORLD' && (
          <OpenWorldView
            activeCharacterId={activePlayingCharacter.id}
            activeCharacterName={activePlayingCharacter.name}
            conanCoins={conanCoins}
            detectiveEnergy={detectiveEnergy}
            blenderCar={blenderCar}
            savedState={openWorldState}
            onSaveState={setOpenWorldState}
            onEnterLandmark={handleEnterWorldLandmark}
            onOpenGarage={() => {
              setRacingReturnScreen('OPEN_WORLD');
              setCurrentScreen('GARAGE');
            }}
            onNpcReward={(coins, energy) => handleNpcReward(coins, energy)}
          />
        )}

        {currentScreen === 'CITY_LOCATION' && (
          <CityLocationView
            locationId={activeMapLocationId}
            conanCoins={conanCoins}
            energy={detectiveEnergy}
            onEatMeal={(cost, gain) => handleEatMeal(cost, gain)}
            onEarnCoins={(amount) => {
              setConanCoins((prev) => {
                const next = prev + amount;
                localStorage.setItem('conan_coins', next.toString());
                return next;
              });
            }}
            onNavigateScreen={(screen) => setCurrentScreen(screen)}
            onReturnToWorld={() => setCurrentScreen('OPEN_WORLD')}
            onOpenShop={() => setIsShopModalOpen(true)}
            onOpenForensics={() => setIsForensicsLabOpen(true)}
            onOpenCharacters={() => setIsCharacterSelectModalOpen(true)}
          />
        )}

        {(currentScreen === 'RACING' || currentScreen === 'GARAGE') && (
          <RacingTrackView
            key={currentScreen}
            conanCoins={conanCoins}
            onSpendCoins={(amount) => {
              if (conanCoins < amount) return false;
              setConanCoins((prev) => {
                const next = Math.max(0, prev - amount);
                localStorage.setItem('conan_coins', next.toString());
                return next;
              });
              return true;
            }}
            onEarnCoins={(amount) => {
              setConanCoins((prev) => {
                const next = prev + amount;
                localStorage.setItem('conan_coins', next.toString());
                return next;
              });
            }}
            onBack={() => setCurrentScreen(racingReturnScreen)}
            onDriveInWorld={() => setCurrentScreen('OPEN_WORLD')}
            garageHeadline={
              currentScreen === 'GARAGE'
                ? 'Gara Độ Xe Beika Auto · 21 Dòng Xe'
                : undefined
            }
            blenderCar={blenderCar}
            onBlenderCarChange={setBlenderCar}
          />
        )}
      </main>

      {/* Gadget Toolbar (Always accessible during investigation screens) */}
      {currentScreen !== 'TITLE' &&
        currentScreen !== 'RACING' &&
        currentScreen !== 'GARAGE' &&
        currentScreen !== 'OPEN_WORLD' && (
        <GadgetToolbar
          activeGlassesMode={activeGlassesMode}
          onToggleGlasses={() => {
            conanAudio.playEpiphany();
            setActiveGlassesMode(!activeGlassesMode);
          }}
          onUseStunDart={() => setIsDeductionOpen(true)}
          hintsRemaining={hintsRemaining}
          onOpenHintModal={() => setIsHintModalOpen(true)}
          isTransformedToKudo={isTransformedToKudo}
          aptxTimeLeft={aptxTimeLeft}
          onUseAptxAntidote={handleUseAptxAntidote}
        />
      )}

      {/* Movie 29 Soundtrack & Voice Equalizer Player */}
      <ConanSoundtrackPlayer
        onOpenMusicManager={() => setIsMusicManagerOpen(true)}
        isAdmin={userProfile.isAdmin}
      />

      {/* Custom Music Manager Modal */}
      <MusicManagerModal
        isOpen={isMusicManagerOpen}
        onClose={() => setIsMusicManagerOpen(false)}
      />

      {/* Detective Character Selection Modal */}
      {isCharacterSelectModalOpen && (
        <CharacterSelectModal
          selectedCharacter={selectedCharacter}
          conanCoins={conanCoins}
          unlockedCharacterIds={unlockedCharacterIds}
          customCharacterPrices={customPrices.characters}
          onUnlockCharacter={handleUnlockCharacter}
          onSelectCharacter={(char) => {
            setSelectedCharacter(char);
            setIsCharacterSelectModalOpen(false);
          }}
          onClose={() => setIsCharacterSelectModalOpen(false)}
        />
      )}

      {/* Real-time Puzzle Modal */}
      {isPuzzleOpen && (
        <RealTimePuzzleModal
          puzzleData={activeCase.realTimePuzzle}
          difficulty={difficulty}
          selectedCharacter={activePlayingCharacter}
          equippedItemsBonusTime={equippedItemsBonusTime}
          manualViewTimeSeconds={customPrices.defusalManualTimeLimit ?? 10}
          gameTimeMultiplier={customPrices.gameTimeMultiplier ?? 1.0}
          penaltyTimeOverride={customPrices.penaltyTimeOverride}
          onSuccess={handlePuzzleSuccess}
          onClose={() => setIsPuzzleOpen(false)}
        />
      )}

      {/* Detective Shop Modal */}
      <DetectiveShopModal
        isOpen={isShopModalOpen}
        onClose={() => setIsShopModalOpen(false)}
        conanCoins={conanCoins}
        purchasedItemIds={purchasedItemIds}
        equippedItemsMap={equippedItemsMap}
        selectedCharacter={selectedCharacter}
        customItemPrices={customPrices.shopItems}
        customItemBonusValues={customPrices.itemBonusValues}
        onBuyItem={handleBuyItem}
        onEquipItem={handleEquipItem}
        onUnequipItem={handleUnequipItem}
      />

      {/* Forensics Lab Modal */}
      <ForensicsLabModal
        isOpen={isForensicsLabOpen}
        onClose={() => setIsForensicsLabOpen(false)}
        evidenceList={activeCase.evidence}
        suspects={activeCase.suspects}
        analyzedSampleIds={analyzedSampleIds}
        onAnalyzeSample={handleAnalyzeSample}
      />

      {/* Deduction Climax Modal */}
      {isDeductionOpen && (
        <DeductionClimaxModal
          currentCase={activeCase}
          onCaseSolved={handleCaseSolved}
          onClose={() => setIsDeductionOpen(false)}
        />
      )}

      {/* User Account Profile Modal */}
      <UserProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        userProfile={userProfile}
        conanCoins={conanCoins}
        onUpdateProfile={(updatedPartial) => {
          handleUpdateProfile({ ...userProfile, ...updatedPartial });
        }}
        onOpenAdminPanel={() => {
          setIsProfileModalOpen(false);
          setIsAdminControlPanelOpen(true);
        }}
      />

      {/* Admin Control Center Modal */}
      <AdminControlPanelModal
        isOpen={isAdminControlPanelOpen}
        onClose={() => setIsAdminControlPanelOpen(false)}
        conanCoins={conanCoins}
        customPrices={customPrices}
        unlockedCharacterIds={unlockedCharacterIds}
        purchasedItemIds={purchasedItemIds}
        onUpdateProfile={handleUpdateProfile}
        onUpdateCoins={(newAmount) => {
          setConanCoins(newAmount);
          localStorage.setItem('conan_coins', newAmount.toString());
        }}
        onUpdateCustomPriceItem={handleUpdateCustomPriceItem}
        onUpdateCustomPriceCharacter={handleUpdateCustomPriceCharacter}
        onUpdateDefusalManualTimeLimit={handleUpdateDefusalManualTimeLimit}
        onUpdateGameMasterConfig={handleUpdateGameMasterConfig}
        onAdminMasterCheatAll={handleAdminMasterCheatAll}
        onUnlockAllCharacters={handleUnlockAllCharacters}
        onUnlockAllItems={handleUnlockAllItems}
        onResetToDefaultPrices={handleResetToDefaultPrices}
        onOpenMusicManager={() => setIsMusicManagerOpen(true)}
      />

      {/* Game Settings & Admin Passcode Modal */}
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        userProfile={userProfile}
        conanCoins={conanCoins}
        customPrices={customPrices}
        unlockedCharacterIds={unlockedCharacterIds}
        purchasedItemIds={purchasedItemIds}
        onUpdateProfile={handleUpdateProfile}
        onUpdateCoins={(newAmount) => {
          setConanCoins(newAmount);
          localStorage.setItem('conan_coins', newAmount.toString());
        }}
        onUpdateCustomPriceItem={handleUpdateCustomPriceItem}
        onUpdateCustomPriceCharacter={handleUpdateCustomPriceCharacter}
        onUpdateCustomItemBonusValue={handleUpdateCustomItemBonusValue}
        onUpdateDefusalManualTimeLimit={handleUpdateDefusalManualTimeLimit}
        onUpdateGameMasterConfig={handleUpdateGameMasterConfig}
        onAdminMasterCheatAll={handleAdminMasterCheatAll}
        onUnlockAllCharacters={handleUnlockAllCharacters}
        onUnlockAllItems={handleUnlockAllItems}
        onResetToDefaultPrices={handleResetToDefaultPrices}
        onOpenMusicManager={() => setIsMusicManagerOpen(true)}
      />

      {/* Case Solved Victory Celebration Modal */}
      {isCaseSolvedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-lg bg-slate-900 border border-amber-500/50 rounded-3xl p-8 shadow-2xl text-center space-y-6">
            <div className="w-20 h-20 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center mx-auto shadow-xl animate-bounce">
              <Trophy className="w-10 h-10 text-amber-400" />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-mono text-amber-400 uppercase tracking-widest font-bold">
                PHÁ GIẢI HOÀN TẤT VỤ ÁN #{activeCase.caseNumber} · {difficulty === 'EASY' ? 'MỨC ĐỘ DỄ' : 'MỨC ĐỘ KHÓ'}
              </div>
              <h2 className="text-2xl font-black text-white">
                XUẤT SẮC! BẠN LÀ THÁM TỬ LỪNG DANH!
              </h2>

              <div className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500/20 border border-amber-400/50 rounded-full text-amber-300 font-bold text-sm shadow-md animate-pulse">
                <span>🪙 THƯỞNG HOÀN THÀNH: +100 XU CONAN!</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed max-w-md mx-auto">
                {activeCase.caseNumber === 1 && 'Tatsumi Ryuichi đã bị áp giải về Sở Cảnh sát Tokyo. Toàn bộ mánh khóe căn phòng khóa kín bằng sợi cước và khối đá lạnh đã được vạch trần trước sự thán phục của Thanh tra Megure và chú Mori!'}
                {activeCase.caseNumber === 2 && 'Quả bom hẹn giờ tại Tháp Tokyo đã được tháo ngòi thành công. Bài thơ Haiku bí mật và kẻ đánh bom đã hoàn toàn quy phục trước trí tuệ của Conan!'}
                {activeCase.caseNumber === 3 && 'Shindo Ren đã phải cúi đầu nhận tội. Viên hồng ngọc Huyết Nguyệt trong chiếc chuông gió đồng và thủ đoạn chén trà bọc sáp độc đã được phơi bày trọn vẹn!'}
              </p>
            </div>

            <div className="flex flex-wrap gap-3 justify-center pt-2">
              <button
                onClick={() => {
                  setIsCaseSolvedModal(false);
                  setCurrentScreen('TITLE');
                }}
                className="flex items-center gap-2 px-5 py-3.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 uppercase tracking-wider transition-all"
              >
                <span>Về Trang Chủ Chọn Vụ Án</span>
              </button>

              {currentCaseIndex < cases.length - 1 ? (
                <button
                  onClick={handleNextCase}
                  className="flex items-center gap-2 px-6 py-3.5 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-red-950/40 uppercase tracking-wider transition-all"
                >
                  <span>Vụ Án Tiếp Theo</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={handleNextCase}
                  className="flex items-center gap-2 px-6 py-3.5 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-red-950/40 uppercase tracking-wider transition-all"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Chơi Lại Từ Đầu</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Evidence Customizer Modal */}
      <EvidenceCustomizerModal
        isOpen={isEvidenceCustomizerOpen}
        onClose={() => setIsEvidenceCustomizerOpen(false)}
        selectedCase={rawActiveCase}
        customCount={customEvidenceCounts[rawActiveCase.id] ?? rawActiveCase.evidence.length}
        onUpdateCustomCount={handleUpdateCustomCount}
        isPixelBWMode={isPixelBWMode}
      />

      {/* Hint Modal */}
      <HintModal
        isOpen={isHintModalOpen}
        onClose={() => setIsHintModalOpen(false)}
        currentCase={activeCase}
        hintsRemaining={hintsRemaining}
        revealedHintLevels={revealedHintLevels}
        onUseHint={handleUseHint}
        isPixelBWMode={isPixelBWMode}
      />
    </div>
  );
}

