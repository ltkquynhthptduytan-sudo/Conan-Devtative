import React, { useState } from 'react';
import {
  MapPin,
  Coffee,
  UtensilsCrossed,
  Compass,
  Navigation,
  Users,
  BookOpen,
  FlaskConical,
  ShoppingBag,
  BatteryCharging,
  Volume2,
  Coins,
  Sparkles,
  CheckCircle2,
  Building2,
  TowerControl,
} from 'lucide-react';
import { BEIKA_LOCATIONS } from '../data/mapData';
import { GameScreen } from '../types';
import { conanAudio } from '../audio/conanSoundEngine';
import { conanVoice } from '../audio/voiceEngine';

interface MenuItem {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  price: number;
  energyRestore: number;
  reactionLine: string;
  speaker: 'CONAN' | 'AGASA' | 'KOGORO_NORMAL';
}

const POIROT_MENU: MenuItem[] = [
  {
    id: 'POIROT_SANDWICH',
    name: 'Sandwich Giăm Bông Amuro',
    subtitle: 'Món tủ trứ danh tại Cafe Poirot',
    description: 'Bánh mì nướng giòn nhẹ kẹp giăm bông hấp rượu vang trắng, rau xà lách giòn và sốt mayonnaise đặc biệt.',
    price: 20,
    energyRestore: 28,
    reactionLine: 'Ngon tuyệt! Bí quyết làm mềm bánh mì của anh Amuro đúng là số một!',
    speaker: 'CONAN',
  },
  {
    id: 'POIROT_NEAPOLITAN',
    name: 'Mỳ Ý Neapolitan Chảo Gang',
    subtitle: 'Phục vụ nóng hổi kèm phô mai',
    description: 'Sợi mỳ Ý xào sốt cà chua đậm đà, xúc xích, ớt chuông xanh và phô mai Parmesan thơm lừng.',
    price: 30,
    energyRestore: 38,
    reactionLine: 'Chà, mùi thơm nức mũi luôn! Ăn xong đĩa mỳ này đầu óc tỉnh táo hẳn!',
    speaker: 'CONAN',
  },
  {
    id: 'POIROT_COFFEE',
    name: 'Cà Phê Rang Xay Poirot',
    subtitle: 'Tăng tập trung suy luận',
    description: 'Ly cà phê pha phin đậm vị kiểu Tokyo cùng sữa tươi ấm, giúp giữ tỉnh táo suốt đêm điều tra.',
    price: 15,
    energyRestore: 20,
    reactionLine: 'Vị cà phê rất thanh, rất hợp để rà soát lại mốc thời gian ngoại phạm!',
    speaker: 'CONAN',
  },
  {
    id: 'POIROT_ORANGE_FREE',
    name: 'Nước Ép Cam & Bánh Quy',
    subtitle: 'Phần quà miễn phí của cô Azusa',
    description: 'Ly nước cam vắt mát lạnh kèm bánh quy bơ dành riêng cho Conan và Đội Thám Tử Nhí.',
    price: 0,
    energyRestore: 15,
    reactionLine: 'Cảm ơn chị Azusa! Uống một ngụm nước cam mát quá đi!',
    speaker: 'CONAN',
  },
];

const SUSHI_MENU: MenuItem[] = [
  {
    id: 'SUSHI_OTORO',
    name: 'Sushi Cá Ngừ Béo Otoro',
    subtitle: 'Hàng thượng hạng · 2 miếng nigiri',
    description: 'Thịt bụng cá ngừ vây xanh vân mỡ tan chảy trên nắm cơm giấm ấm vừa vặn cùng wasabi tươi.',
    price: 35,
    energyRestore: 42,
    reactionLine: 'Chà! Otoro tươi ngon tan ngay đầu lưỡi! Bác Wakita cuốn khéo thật đấy!',
    speaker: 'CONAN',
  },
  {
    id: 'SUSHI_SALMON',
    name: 'Sushi Cá Hồi Tươi Aburi',
    subtitle: 'Khò lửa nhẹ · 2 miếng nigiri',
    description: 'Lát cá hồi Na Uy béo ngậy khò lửa thơm lừng, phủ chút hành lá và xì dầu ủ lâu năm.',
    price: 25,
    energyRestore: 30,
    reactionLine: 'Ngon xuất sắc! Đúng là quán sushi ngon nhất phố Beika số 5!',
    speaker: 'CONAN',
  },
  {
    id: 'SUSHI_TAMAGO',
    name: 'Sushi Trứng Cuộn Tamago',
    subtitle: 'Vị ngọt thanh truyền thống',
    description: 'Trứng cuộn Nhật mềm mịn nhiều lớp đặt trên cơm dẻo buộc rong biển nori giòn tan.',
    price: 15,
    energyRestore: 22,
    reactionLine: 'Sushi trứng ngọt dịu dễ ăn quá, thêm năng lượng để phá án rồi!',
    speaker: 'CONAN',
  },
  {
    id: 'SUSHI_TEA_FREE',
    name: 'Trà Xanh Uji Nóng & Gừng Hồng',
    subtitle: 'Phục vụ miễn phí tại quầy',
    description: 'Chén trà xanh nóng bốc khói giúp làm ấm người và giữ đầu óc sảng khoái trước giờ suy luận.',
    price: 0,
    energyRestore: 14,
    reactionLine: 'Chén trà xanh ấm bụng thật, cảm ơn chú đầu bếp Wakita ạ!',
    speaker: 'CONAN',
  },
];

interface CityLocationViewProps {
  locationId: string;
  conanCoins: number;
  energy: number;
  onEatMeal: (cost: number, energyGain: number, dishName: string) => boolean;
  onNavigateScreen: (screen: GameScreen) => void;
  onTravelToLocation: (locId: string) => void;
  onOpenMap: () => void;
  onOpenShop: () => void;
  onOpenForensics: () => void;
  onOpenCharacters: () => void;
}

export const CityLocationView: React.FC<CityLocationViewProps> = ({
  locationId,
  conanCoins,
  energy,
  onEatMeal,
  onNavigateScreen,
  onTravelToLocation,
  onOpenMap,
  onOpenShop,
  onOpenForensics,
  onOpenCharacters,
}) => {
  const [lastOrderBanner, setLastOrderBanner] = useState<string | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [mealsCount, setMealsCount] = useState<number>(0);

  const location = BEIKA_LOCATIONS.find((l) => l.id === locationId) || BEIKA_LOCATIONS[0];
  const isPoirot = location.id === 'LOC_POIROT';
  const isSushi = location.id === 'LOC_SUSHI_IROHA';
  const isDiningSpot = isPoirot || isSushi;
  const menuItems = isPoirot ? POIROT_MENU : isSushi ? SUSHI_MENU : [];

  const handleOrderDish = (item: MenuItem) => {
    setOrderError(null);
    if (item.price > conanCoins) {
      conanAudio.playDramaticShock();
      setOrderError(`Không đủ Xu Conan (cần ${item.price} xu). Bạn có thể chọn món miễn phí bên dưới!`);
      return;
    }

    const ok = onEatMeal(item.price, item.energyRestore, item.name);
    if (!ok) return;

    conanAudio.playEpiphany();
    conanVoice.speak(item.speaker, item.reactionLine);
    setMealsCount((c) => c + 1);
    setLastOrderBanner(
      `Đã thưởng thức ${item.name} (+${item.energyRestore}% thể lực)! "${item.reactionLine}"`
    );
  };

  const handleSpeakDialogue = () => {
    conanAudio.playClueFound();
    if (location.id === 'LOC_MORI_AGENCY') {
      conanVoice.speak('KOGORO_NORMAL', location.dialoguePreview);
    } else if (location.id === 'LOC_POLICE_HQ') {
      conanVoice.speak('MEGURE', location.dialoguePreview);
    } else if (location.id === 'LOC_AGASA_LAB') {
      conanVoice.speak('AGASA', location.dialoguePreview);
    } else {
      conanVoice.speak('CONAN', location.dialoguePreview);
    }
  };

  const renderLocationIcon = () => {
    if (isPoirot) return <Coffee className="w-6 h-6 text-amber-400" />;
    if (isSushi) return <UtensilsCrossed className="w-6 h-6 text-red-400" />;
    if (location.id === 'LOC_AGASA_LAB') return <FlaskConical className="w-6 h-6 text-purple-400" />;
    if (location.id === 'LOC_TOKYO_TOWER') return <TowerControl className="w-6 h-6 text-cyan-400" />;
    return <Building2 className="w-6 h-6 text-blue-400" />;
  };

  return (
    <div className="min-h-[calc(100vh-65px)] w-full bg-slate-950 text-slate-100 px-3 sm:px-6 py-4 sm:py-6 pb-28 lg:pb-20">
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Top Location Hero Card */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="p-3 bg-slate-950 border border-slate-700 rounded-2xl shrink-0">
                {renderLocationIcon()}
              </div>
              <div>
                <div className="text-[11px] font-mono text-red-400 font-bold tracking-wider uppercase">
                  ĐANG CÓ MẶT TẠI · {location.subtitle}
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-white mt-0.5">
                  {location.name}
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed max-w-2xl">
                  {location.description}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={onOpenMap}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all cursor-pointer active:scale-95 whitespace-nowrap"
              >
                <Navigation className="w-4 h-4 shrink-0" />
                <span>Mở Bản Đồ Beika</span>
              </button>

              <button
                onClick={() => onNavigateScreen('CRIME_SCENE')}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-all cursor-pointer active:scale-95 whitespace-nowrap"
              >
                <Compass className="w-4 h-4 shrink-0" />
                <span>Về Hiện Trường</span>
              </button>
            </div>
          </div>

          {/* Character Greeting + Energy & Coin Bar */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-3 border-t border-slate-800">
            <div className="md:col-span-8 flex items-center justify-between gap-3 p-3 bg-slate-950/85 border border-slate-800 rounded-xl">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-amber-400 mb-0.5">
                  👤 {location.characterPresent}
                </div>
                <p className="text-xs text-slate-200 italic leading-relaxed">
                  "{location.dialoguePreview}"
                </p>
              </div>
              <button
                onClick={handleSpeakDialogue}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 cursor-pointer shrink-0"
                title="Nghe lời thoại nhân vật"
              >
                <Volume2 className="w-4 h-4 text-amber-400" />
              </button>
            </div>

            <div className="md:col-span-4 p-3 bg-slate-950/85 border border-slate-800 rounded-xl flex flex-col justify-center gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-emerald-300">
                  <BatteryCharging className="w-4 h-4 text-emerald-400" />
                  Thể lực thám tử
                </span>
                <span className="font-mono tabular-nums font-bold text-white">{energy}%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-300"
                  style={{ width: `${energy}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="flex items-center gap-1 font-mono tabular-nums text-amber-300 font-bold">
                  <Coins className="w-3.5 h-3.5 text-amber-400" />
                  {conanCoins.toLocaleString('vi-VN')} Xu Conan
                </span>
                {isDiningSpot && (
                  <span className="font-mono tabular-nums">Đã dùng: {mealsCount} món</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Dining Menu Section for Café Poirot & Quán Sushi Beika Iroha */}
        {isDiningSpot && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                {isPoirot ? (
                  <Coffee className="w-5 h-5 text-amber-400" />
                ) : (
                  <UtensilsCrossed className="w-5 h-5 text-red-400" />
                )}
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    {isPoirot ? 'Thực Đơn Quán Cafe Poirot' : 'Thực Đơn Quán Sushi Beika Iroha'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    Chọn món ăn và đồ uống để hồi phục thể lực tinh thần trước khi phá án
                  </p>
                </div>
              </div>

              <button
                onClick={() => onTravelToLocation(isPoirot ? 'LOC_SUSHI_IROHA' : 'LOC_POIROT')}
                className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-amber-300 cursor-pointer whitespace-nowrap"
              >
                {isPoirot ? (
                  <>
                    <UtensilsCrossed className="w-3.5 h-3.5" />
                    <span>Sang Quán Sushi Kế Bên</span>
                  </>
                ) : (
                  <>
                    <Coffee className="w-3.5 h-3.5" />
                    <span>Xuống Quán Cafe Poirot</span>
                  </>
                )}
              </button>
            </div>

            {lastOrderBanner && (
              <div className="flex items-center gap-2.5 p-3 bg-emerald-950/50 border border-emerald-500/40 rounded-xl text-xs text-emerald-200 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{lastOrderBanner}</span>
              </div>
            )}

            {orderError && (
              <div className="flex items-center gap-2.5 p-3 bg-red-950/50 border border-red-500/40 rounded-xl text-xs text-red-200 font-medium">
                <Sparkles className="w-4 h-4 text-red-400 shrink-0" />
                <span>{orderError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {menuItems.map((item) => {
                const canAfford = item.price <= conanCoins;
                return (
                  <div
                    key={item.id}
                    className="p-4 bg-slate-950/85 border border-slate-800 hover:border-amber-500/40 rounded-xl flex flex-col justify-between gap-3 transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-white">{item.name}</h3>
                        <span className="font-mono tabular-nums text-xs font-bold text-emerald-400 whitespace-nowrap shrink-0">
                          +{item.energyRestore}% thể lực
                        </span>
                      </div>
                      <div className="text-[11px] text-amber-400/90 mt-0.5">{item.subtitle}</div>
                      <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                      <span className="font-mono tabular-nums text-xs font-bold text-amber-300">
                        {item.price === 0 ? 'Miễn phí (0 xu)' : `${item.price} Xu Conan`}
                      </span>

                      <button
                        onClick={() => handleOrderDish(item)}
                        disabled={!canAfford}
                        className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer active:scale-95 whitespace-nowrap ${
                          canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                        }`}
                      >
                        {item.price === 0 ? 'Thưởng Thức Miễn Phí' : 'Gọi Món & Ăn'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Contextual Actions for Non-Dining Beika Locations */}
        {!isDiningSpot && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
            <h2 className="text-sm sm:text-base font-bold text-white">
              Hoạt Động Tại {location.name}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(location.id === 'LOC_MORI_AGENCY' || location.id === 'LOC_POLICE_HQ') && (
                <>
                  <button
                    onClick={() => onNavigateScreen('SUSPECTS')}
                    className="p-4 bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-red-500/50 rounded-xl text-left transition-all cursor-pointer space-y-1.5"
                  >
                    <Users className="w-5 h-5 text-red-400" />
                    <div className="text-sm font-bold text-white">Thẩm Vấn Nghi Can</div>
                    <p className="text-xs text-slate-400">
                      Đối chiếu hồ sơ lời khai và vạch trần điểm mâu thuẫn.
                    </p>
                  </button>

                  <button
                    onClick={() => onNavigateScreen('EVIDENCE')}
                    className="p-4 bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-emerald-500/50 rounded-xl text-left transition-all cursor-pointer space-y-1.5"
                  >
                    <BookOpen className="w-5 h-5 text-emerald-400" />
                    <div className="text-sm font-bold text-white">Mở Sổ Tang Chứng</div>
                    <p className="text-xs text-slate-400">
                      Rà soát các bằng chứng đã thu thập trong vụ án hiện tại.
                    </p>
                  </button>
                </>
              )}

              {location.id === 'LOC_MORI_AGENCY' && (
                <button
                  onClick={onOpenCharacters}
                  className="p-4 bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/50 rounded-xl text-left transition-all cursor-pointer space-y-1.5"
                >
                  <Sparkles className="w-5 h-5 text-amber-400" />
                  <div className="text-sm font-bold text-white">Đổi Nhân Vật Phá Án</div>
                  <p className="text-xs text-slate-400">
                    Chọn Conan, Kaito Kid, Heiji hoặc Haibara đồng hành.
                  </p>
                </button>
              )}

              {location.id === 'LOC_AGASA_LAB' && (
                <>
                  <button
                    onClick={onOpenForensics}
                    className="p-4 bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-purple-500/50 rounded-xl text-left transition-all cursor-pointer space-y-1.5"
                  >
                    <FlaskConical className="w-5 h-5 text-purple-400" />
                    <div className="text-sm font-bold text-white">Phòng Giám Định Pháp Y</div>
                    <p className="text-xs text-slate-400">
                      Phân tích mẫu ADN, vân tay và độc chất cùng Haibara.
                    </p>
                  </button>

                  <button
                    onClick={onOpenShop}
                    className="p-4 bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/50 rounded-xl text-left transition-all cursor-pointer space-y-1.5"
                  >
                    <ShoppingBag className="w-5 h-5 text-amber-400" />
                    <div className="text-sm font-bold text-white">Cửa Hàng Bảo Bối Agasa</div>
                    <p className="text-xs text-slate-400">
                      Nâng cấp đồng hồ, giày tăng lực và dụng cụ phá án.
                    </p>
                  </button>
                </>
              )}

              {location.id === 'LOC_TOKYO_TOWER' && (
                <button
                  onClick={() => onNavigateScreen('CRIME_SCENE')}
                  className="p-4 bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-cyan-500/50 rounded-xl text-left transition-all cursor-pointer space-y-1.5"
                >
                  <Compass className="w-5 h-5 text-cyan-400" />
                  <div className="text-sm font-bold text-white">Quan Sát Hiện Trường 3D</div>
                  <p className="text-xs text-slate-400">
                    Trở lại hiện trường khảo sát chi tiết hướng gió và manh mối.
                  </p>
                </button>
              )}

              {/* Quick travel cards to Café Poirot & Quán Sushi from any city location */}
              <button
                onClick={() => onTravelToLocation('LOC_POIROT')}
                className="p-4 bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/50 rounded-xl text-left transition-all cursor-pointer space-y-1.5"
              >
                <Coffee className="w-5 h-5 text-amber-400" />
                <div className="text-sm font-bold text-white">Ghé Quán Cafe Poirot</div>
                <p className="text-xs text-slate-400">
                  Ăn bánh sandwich của Amuro và uống cà phê hồi thể lực.
                </p>
              </button>

              <button
                onClick={() => onTravelToLocation('LOC_SUSHI_IROHA')}
                className="p-4 bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-red-500/50 rounded-xl text-left transition-all cursor-pointer space-y-1.5"
              >
                <UtensilsCrossed className="w-5 h-5 text-red-400" />
                <div className="text-sm font-bold text-white">Ăn Tại Quán Sushi Iroha</div>
                <p className="text-xs text-slate-400">
                  Thưởng thức sushi cá ngừ Otoro và trà xanh nóng.
                </p>
              </button>
            </div>
          </div>
        )}

        {/* Quick Destination Switcher Strip */}
        <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-3 sm:p-4">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider mb-2.5">
            Chuyển Nhanh Đến Địa Điểm Khác Ở Beika
          </div>
          <div className="flex flex-wrap gap-2">
            {BEIKA_LOCATIONS.map((loc) => {
              const isCurrent = loc.id === location.id;
              return (
                <button
                  key={loc.id}
                  onClick={() => onTravelToLocation(loc.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    isCurrent
                      ? 'bg-red-600 border-red-400 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                  }`}
                >
                  <MapPin className={`w-3.5 h-3.5 ${isCurrent ? 'text-white' : 'text-red-400'}`} />
                  <span>{loc.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
