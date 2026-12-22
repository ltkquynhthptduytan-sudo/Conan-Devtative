import React, { useState } from 'react';
import {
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
  Car,
  Home,
  PartyPopper,
  Fish,
  Drumstick,
  Gift,
  Gamepad2,
  Waves,
  Trophy,
} from 'lucide-react';
import { BEIKA_LOCATIONS } from '../data/mapData';
import { GameScreen } from '../types';
import { conanAudio } from '../audio/conanSoundEngine';
import { conanVoice } from '../audio/voiceEngine';
import {
  FestivalGamesModal,
  FestivalStallGameId,
} from './FestivalGamesModal';
import { ToyGamesModal } from './ToyGamesModal';
import { SportsGamesModal } from './SportsGamesModal';
import type { SportGameId } from '../three/beachAndSportsBuilder';
import {
  addOwnedToy,
  loadOwnedToys,
  TOY_STORE_MENU,
  ToyPlayGameId,
} from '../data/toysData';
import {
  EatingEffectOverlay,
  EatingEffectPayload,
} from './EatingEffectOverlay';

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
  {
    id: 'POIROT_BANHMI_CHAO',
    name: 'Bánh Mì Chảo Phố Cổ Đặc Biệt',
    subtitle: 'Trứng ốp la, pate béo & xíu mại nóng',
    description: 'Chảo gang sôi xèo xèo gồm trứng lòng đào, pate gan béo ngậy, xúc xích, xíu mại ăn cùng bánh mì giòn rụm.',
    price: 22,
    energyRestore: 38,
    reactionLine: 'Bánh mì giòn chấm sốt chảo gang ngon đỉnh nóc kịch trần!',
    speaker: 'CONAN',
  },
  {
    id: 'POIROT_SALT_COFFEE',
    name: 'Cà Phê Muối Kem Béo Huế',
    subtitle: 'Trend cực hot giới trẻ',
    description: 'Cà phê đậm vị phủ lớp kem muối mặn ngọt sánh mịn uống vào tỉnh táo ngay tức thì.',
    price: 16,
    energyRestore: 26,
    reactionLine: 'Cà phê muối béo ngậy dịu nhẹ ngon tuyệt vời!',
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
  {
    id: 'SUSHI_DRAGON_ROLL',
    name: 'Cơm Cuộn Rồng Đen Sốt Cay',
    subtitle: '8 miếng cuốn tôm tempura & bơ béo',
    description: 'Tôm chiên giòn cuộn rong biển phủ bơ tươi, sốt mayonnaise cay và trứng cá hồi lấp lánh.',
    price: 28,
    energyRestore: 36,
    reactionLine: 'Từng miếng cơm cuộn giòn béo đậm đà khó cưỡng!',
    speaker: 'CONAN',
  },
  {
    id: 'SUSHI_GYOZA',
    name: 'Há Cảo Tôm Chiên Giòn Gyoza',
    subtitle: '5 miếng vàng giòn chấm xì dầu gừng',
    description: 'Bánh xếp Nhật áp chảo đáy giòn rụm nhân tôm thịt mọng nước thơm mùi tỏi gừng.',
    price: 18,
    energyRestore: 26,
    reactionLine: 'Gyoza nóng hổi giòn tan cắn vào mọng nước quá!',
    speaker: 'CONAN',
  },
];

const FESTIVAL_MENU: MenuItem[] = [
  {
    id: 'FEST_TAKOYAKI',
    name: 'Takoyaki Bạch Tuộc Nóng Hổi',
    subtitle: 'Quầy Nướng Lễ Hội Beika Matsuri',
    description: '6 viên bánh bạch tuộc nướng giòn bên ngoài, mềm béo bên trong phủ sốt Nhật, mayonnaise và cá bào nhảy múa.',
    price: 15,
    energyRestore: 28,
    reactionLine: 'Takoyaki nóng hổi ngon quá! Hèn gì Genta ăn một lúc hai hộp liền!',
    speaker: 'CONAN',
  },
  {
    id: 'FEST_KAKIGORI',
    name: 'Đá Bào Kakigori Dâu Tây & Matcha',
    subtitle: 'Quầy Giải Nhiệt Mùa Hè',
    description: 'Đá bào mịn như tuyết rưới siro dâu Nhật ngọt mát kèm sữa đặc thơm ngậy.',
    price: 10,
    energyRestore: 20,
    reactionLine: 'Mát lạnh cả người! Ngồi dưới đèn lồng lễ hội ăn đá bào đúng là hết sẩy!',
    speaker: 'CONAN',
  },
  {
    id: 'FEST_OKONOMIYAKI',
    name: 'Bánh Xèo Nhật Okonomiyaki',
    subtitle: 'Đặc sản Hội Chợ Đêm',
    description: 'Bánh xèo bắp cải thịt heo áp chảo đậm đà chuẩn vị Osaka của Hattori Heiji.',
    price: 20,
    energyRestore: 34,
    reactionLine: 'Hương vị Okonomiyaki này khiến mình nhớ tới cậu bạn Heiji ở Osaka ghê!',
    speaker: 'CONAN',
  },
  {
    id: 'FEST_APPLE_FREE',
    name: 'Táo Kẹo Ringo Ame & Trà Lạnh',
    subtitle: 'Quà Lễ Hội Miễn Phí Đội Thám Tử Nhí',
    description: 'Táo giòn phủ caramel đỏ óng ánh lễ hội kèm ly trà lúa mạch mát lạnh.',
    price: 0,
    energyRestore: 16,
    reactionLine: 'Kẹo táo giòn rụm ngọt thanh! Bọn trẻ Đội Thám Tử Nhí chắc thích mê luôn!',
    speaker: 'CONAN',
  },
];

const JOLLIBEE_MENU: MenuItem[] = [
  {
    id: 'JB_CHICKENJOY',
    name: 'Combo Gà Giòn Vui Vẻ Chickenjoy (2 Miếng)',
    subtitle: 'Món bán chạy nhất tại Jollibee Beika',
    description: '2 miếng gà rán da giòn rụm mọng nước chấm sốt gravy đậm đà kèm khoai tây chiên giòn và Pepsi mát lạnh.',
    price: 25,
    energyRestore: 36,
    reactionLine: 'Gà rán Chickenjoy giòn rụm chấm sốt tiêu ngon tuyệt đỉnh luôn!',
    speaker: 'CONAN',
  },
  {
    id: 'JB_SPAGHETTI',
    name: 'Mỳ Ý Bò Băm Phô Mai Jolly Spaghetti',
    subtitle: 'Sốt cà chua ngọt dịu & xúc xích',
    description: 'Sợi mỳ Ý phủ đầy sốt thịt băm đậm vị, xúc xích thái lát và phô mai bào béo ngậy.',
    price: 20,
    energyRestore: 28,
    reactionLine: 'Mỳ Ý Jollibee nhiều phô mai quá! Ăn xong đĩa này tràn đầy năng lượng phá án!',
    speaker: 'CONAN',
  },
  {
    id: 'JB_BURGER',
    name: 'Burger Gà Giòn Cay & Khoai Tây Lắc',
    subtitle: 'Kèm xà lách giòn & phô mai',
    description: 'Bánh burger kẹp phi-lê gà chiên giòn cay nhẹ, sốt mayo thơm béo cùng khoai tây lắc phô mai.',
    price: 18,
    energyRestore: 25,
    reactionLine: 'Burger gà giòn cay vừa miệng thật! Rất hợp cho buổi tuần tra phố Beika!',
    speaker: 'CONAN',
  },
  {
    id: 'JB_MIX_COMBO',
    name: 'Combo Mỳ Ý & Gà Giòn Vui Vẻ',
    subtitle: 'Bộ đôi trứ danh Gà Rán + Jolly Spaghetti',
    description: 'Phần ăn thịnh soạn gồm 1 miếng gà Chickenjoy giòn rụm, 1 đĩa mỳ Ý bò băm phô mai và ly Pepsi lớn.',
    price: 32,
    energyRestore: 45,
    reactionLine: 'Combo cả Gà Rán lẫn Mỳ Ý ăn cực kỳ đã! Đủ sức truy đuổi băng Áo Đen suốt cả ngày luôn!',
    speaker: 'CONAN',
  },
  {
    id: 'JB_SPICY_RICE',
    name: 'Gà Sốt Cay Chilli & Cơm Trắng',
    subtitle: 'Cay nồng kích thích vị giác',
    description: 'Miếng gà rán phủ lớp sốt cay ngọt đặc biệt ăn kèm cơm trắng dẻo thơm và súp rau củ.',
    price: 28,
    energyRestore: 40,
    reactionLine: 'Gà sốt cay đậm đà bắt cơm quá! Hương vị cay nhẹ làm mình tỉnh táo hẳn!',
    speaker: 'CONAN',
  },
  {
    id: 'JB_BURGER_STEAK',
    name: 'Cơm Bò Băm Sốt Tiêu Đen & Nấm',
    subtitle: 'Bít tết kiểu Jollibee mềm thơm',
    description: 'Hai miếng bò băm áp chảo mềm ngọt rưới sốt nấm tiêu đen béo ngậy dùng cùng cơm nóng.',
    price: 22,
    energyRestore: 32,
    reactionLine: 'Thịt bò mềm thấm đẫm sốt nấm tiêu đen thơm phức! Ngon không kém nhà hàng luôn!',
    speaker: 'CONAN',
  },
  {
    id: 'JB_PEACH_MANGO_PIE',
    name: 'Bánh Nhân Đào Xoài Chiên Giòn',
    subtitle: 'Món tráng miệng vỏ giòn nhân ấm',
    description: 'Vỏ bánh ngàn lớp chiên vàng giòn tan ôm trọn nhân mứt đào và xoài nhiệt đới ngọt thanh.',
    price: 12,
    energyRestore: 22,
    reactionLine: 'Vỏ bánh giòn rụm, nhân đào xoài ngọt thanh ấm nóng thích mê luôn!',
    speaker: 'CONAN',
  },
  {
    id: 'JB_CHEESE_FRIES_TEA',
    name: 'Khoai Tây Lắc Phô Mai & Trà Xoài Dứa',
    subtitle: 'Ăn vặt giải nhiệt cực cuốn',
    description: 'Khoai tây chiên giòn phủ bột phô mai mặn ngọt béo ngậy kèm ly trà trái cây nhiệt đới mát lạnh.',
    price: 14,
    energyRestore: 24,
    reactionLine: 'Khoai tây lắc phô mai giòn tan uống kèm trà xoài dứa mát rượi đúng bài!',
    speaker: 'CONAN',
  },
  {
    id: 'JB_SUNDAE_FREE',
    name: 'Kem Tươi Vani & Trà Đào Mát Lạnh',
    subtitle: 'Phần quà miễn phí từ Chú Ong Jollibee',
    description: 'Ly kem tươi vani mát lạnh kèm trà đào thanh mát giúp hạ nhiệt tức thì.',
    price: 0,
    energyRestore: 15,
    reactionLine: 'Kem mát lạnh ngon quá! Cảm ơn chú ong Jollibee nhiều ạ!',
    speaker: 'CONAN',
  },
  {
    id: 'JB_CRISPY_CHICKEN_RICE',
    name: 'Cơm Gà Xối Mỡ Da Giòn',
    subtitle: 'Món mới siêu no tại Jollibee Beika',
    description: 'Đùi gà xối mỡ da nổ giòn rụm ăn kèm cơm chiên tỏi thơm lừng, dưa leo và nước mắm tỏi ớt.',
    price: 26,
    energyRestore: 40,
    reactionLine: 'Da gà giòn tan ăn kèm cơm nóng hết sẩy con bà bảy!',
    speaker: 'CONAN',
  },
  {
    id: 'JB_SPICY_NOODLE_7',
    name: 'Mỳ Cay 7 Cấp Độ Hải Sản',
    subtitle: 'Tôm, mực, bò Mỹ & kim chi chua cay',
    description: 'Tô mỳ cay nóng hổi đầy ắp tôm, mực vòng, nấm kim châm và nước dùng cay nồng bùng vị.',
    price: 30,
    energyRestore: 44,
    reactionLine: 'Cay xé lưỡi mà ngon chảy nước mắt! Tỉnh táo hẳn để phá án!',
    speaker: 'CONAN',
  },
  {
    id: 'JB_BOBA_MILKTEA',
    name: 'Trà Sữa Trân Châu Đường Đen',
    subtitle: 'Size L đầy ắp topping trân châu',
    description: 'Trà sữa thơm ngậy hòa quyện đường đen nấu kẹo và trân châu dẻo dai cực cuốn.',
    price: 16,
    energyRestore: 26,
    reactionLine: 'Trân châu dẻo dai béo ngậy quá trời ngon luôn!',
    speaker: 'CONAN',
  },
];

const JAPANESE_RESTAURANT_MENU: MenuItem[] = [
  {
    id: 'JP_RAMEN_TONKOTSU',
    name: 'Ramen Tonkotsu Trứng Lòng Đào',
    subtitle: 'Nước dùng xương ninh 12 giờ đậm vị Tokyo',
    description: 'Sợi mì Ramen dai ngon quyện nước dùng béo thơm, thịt xá xíu nướng xém cạnh, trứng lòng đào và hành lá.',
    price: 26,
    energyRestore: 38,
    reactionLine: 'Húp ngụm nước Ramen nóng hổi béo ngậy, sảng khoái cả người luôn!',
    speaker: 'CONAN',
  },
  {
    id: 'JP_SASHIMI_BOAT',
    name: 'Thuyền Sashimi Cá Hồi & Cá Ngừ Tươi',
    subtitle: 'Cắt lát chuẩn vị biển Nhật Bản',
    description: 'Tổng hợp cá hồi Na Uy béo ngọt, cá ngừ đỏ, bạch tuộc và sò điệp tươi dùng kèm wasabi và nước tương shoyu.',
    price: 38,
    energyRestore: 48,
    reactionLine: 'Cá tươi tan ngay trong miệng! Đúng đẳng cấp nhà hàng Sakura Tei!',
    speaker: 'CONAN',
  },
  {
    id: 'JP_UNAGI_DON',
    name: 'Cơm Lươn Nhật Nướng Sốt Kabayaki',
    subtitle: 'Món bổ dưỡng đặc trưng mùa hè Nhật',
    description: 'Phi-lê lươn nướng than hồng phủ sốt ngọt mặn đậm đà đặt trên bát cơm Nhật dẻo thơm.',
    price: 34,
    energyRestore: 44,
    reactionLine: 'Lươn nướng mềm thơm thấm sốt kabayaki tuyệt hảo!',
    speaker: 'CONAN',
  },
  {
    id: 'JP_SUKIYAKI_POT',
    name: 'Nồi Lẩu Bò Sukiyaki Đậu Hũ Nấm',
    subtitle: 'Ăn nóng bên bàn Tatami truyền thống',
    description: 'Thịt bò thái mỏng, nấm đông cô, rau cải thảo và đậu hũ non nấu trong nước dùng tương ngọt thơm lừng.',
    price: 42,
    energyRestore: 54,
    reactionLine: 'Lẩu Sukiyaki nóng hổi ăn kèm trứng tươi béo ngậy, phục hồi năng lượng tối đa!',
    speaker: 'CONAN',
  },
  {
    id: 'JP_TEMPURA_SET',
    name: 'Tempura Tôm Sú & Rau Củ Giòn Rụm',
    subtitle: 'Lớp bột mỏng nhẹ chuẩn đầu bếp Tokyo',
    description: 'Tôm sú tươi, bí đỏ và khoai lang chiên giòn tan chấm sốt Tentsuyu củ cải bào mát dịu.',
    price: 24,
    energyRestore: 32,
    reactionLine: 'Vỏ Tempura giòn rụm mà không hề ngấy! Ngon quá đi mất!',
    speaker: 'CONAN',
  },
  {
    id: 'JP_WAGYU_BENTO',
    name: 'Hộp Cơm Bento Bò Wagyu Cao Cấp',
    subtitle: 'Đầy đủ món nóng, salad & súp Miso',
    description: 'Hộp Bento sang trọng gồm bò Wagyu áp chảo, trứng cuộn Tamago, sushi cuộn và bát súp Miso ấm.',
    price: 40,
    energyRestore: 50,
    reactionLine: 'Cơm Bento bò Wagyu thơm lừng mềm tan luôn!',
    speaker: 'CONAN',
  },
  {
    id: 'JP_MATCHA_PARFAIT',
    name: 'Kem Matcha Uji & Bánh Mochi Đậu Đỏ',
    subtitle: 'Món tráng miệng thanh mát kiểu Kyoto',
    description: 'Kem trà xanh Uji đắng nhẹ thơm béo kết hợp mochi dẻo mềm và đậu đỏ ngọt dịu.',
    price: 16,
    energyRestore: 24,
    reactionLine: 'Vị Matcha thanh dịu hòa quyện mochi dẻo ngon hết sảy!',
    speaker: 'CONAN',
  },
  {
    id: 'JP_TEA_FREE',
    name: 'Trà Xanh Matcha Nóng & Bánh Gạo',
    subtitle: 'Mời miễn phí từ Đầu Bếp Trưởng Kenshiro',
    description: 'Tách trà xanh ấm bụng kèm bánh gạo nướng giòn giúp tỉnh táo suy luận.',
    price: 0,
    energyRestore: 16,
    reactionLine: 'Trà xanh thơm quá! Cảm ơn đầu bếp Kenshiro nhiều ạ!',
    speaker: 'CONAN',
  },
  {
    id: 'JP_BLACK_RAMEN',
    name: 'Ramen Tỏi Đen Black Garlic Xá Xíu',
    subtitle: 'Phiên bản đặc biệt dầu tỏi đen Hokkaido',
    description: 'Sợi mì dai quyện dầu tỏi đen phi thơm lừng, 2 lát xá xíu dày, măng muối và trứng lòng đào.',
    price: 32,
    energyRestore: 42,
    reactionLine: 'Mùi tỏi đen thơm nức mũi, húp nước dùng đã gì đâu!',
    speaker: 'CONAN',
  },
  {
    id: 'JP_WAGYU_BBQ',
    name: 'Thịt Nướng Wagyu Yakiniku Chảo Gang',
    subtitle: 'Thịt bò vân mỡ nướng than hồng',
    description: 'Lát bò Wagyu cao cấp nướng nhanh trên than hồng chấm sốt tare ngọt dịu kèm tỏi nướng.',
    price: 46,
    energyRestore: 58,
    reactionLine: 'Thịt bò Wagyu mềm tan ngay trên đầu lưỡi, tuyệt đỉnh!',
    speaker: 'CONAN',
  },
  {
    id: 'JP_CHEESE_TAKO',
    name: 'Takoyaki Phô Mai Chảy Kéo Sợi',
    subtitle: '6 viên phủ Mozzarella nướng khò',
    description: 'Bánh bạch tuộc nóng hổi phủ phô mai Mozzarella béo ngậy kéo sợi siêu dài.',
    price: 18,
    energyRestore: 28,
    reactionLine: 'Phô mai béo ngậy kéo sợi dài ơi là dài luôn!',
    speaker: 'CONAN',
  },
];

const BEACH_MENU: MenuItem[] = [
  {
    id: 'BEACH_COCONUT',
    name: 'Nước Dừa Tươi Lạnh & Cơm Dừa Non',
    subtitle: 'Giải nhiệt tức thì trên Bãi Biển Beika',
    description: 'Trái dừa tươi ướp lạnh ngọt mát giúp hạ nhiệt nhanh sau khi lướt sóng và bơi lội.',
    price: 12,
    energyRestore: 22,
    reactionLine: 'Uống ngụm nước dừa mát lạnh giữa gió biển Beika thật sảng khoái!',
    speaker: 'CONAN',
  },
  {
    id: 'BEACH_SEAFOOD_BBQ',
    name: 'Tiệc Xiên Nướng Hải Sản Bãi Biển',
    subtitle: 'Tôm nướng muối ớt & mực nướng bơ tỏi',
    description: 'Hải sản tươi rói nướng than hoa thơm lừng ngay tại quầy Beach Bar bên bờ cát.',
    price: 28,
    energyRestore: 40,
    reactionLine: 'Hải sản nướng BBQ thơm lừng luôn! Đủ sức chơi cả 5 môn thể thao!',
    speaker: 'CONAN',
  },
  {
    id: 'BEACH_SHAVED_ICE',
    name: 'Đá Bào Trái Cây Nhiệt Đới',
    subtitle: 'Siro xoài, dâu tây & sữa đặc',
    description: 'Tô đá bào tuyết mát rượi phủ đầy trái cây tươi và kem vani.',
    price: 14,
    energyRestore: 24,
    reactionLine: 'Mát lạnh tan ngay đầu lưỡi!',
    speaker: 'CONAN',
  },
  {
    id: 'BEACH_JUICE_FREE',
    name: 'Nước Ép Dứa Tươi Mát Lạnh',
    subtitle: 'Món mời miễn phí tại Beach Bar',
    description: 'Ly nước ép dứa ngọt dịu tiếp thêm vitamin C sau khi tắm biển.',
    price: 0,
    energyRestore: 15,
    reactionLine: 'Cảm ơn cứu hộ Kai! Nước ép dứa ngon tuyệt!',
    speaker: 'CONAN',
  },
];

interface CityLocationViewProps {
  locationId: string;
  conanCoins: number;
  energy: number;
  onEatMeal: (cost: number, energyGain: number, dishName: string) => boolean;
  onEarnCoins?: (coinsGain: number) => void;
  onNavigateScreen: (screen: GameScreen) => void;
  onReturnToWorld: () => void;
  onOpenShop: () => void;
  onOpenForensics: () => void;
  onOpenCharacters: () => void;
}

export const CityLocationView: React.FC<CityLocationViewProps> = ({
  locationId,
  conanCoins,
  energy,
  onEatMeal,
  onEarnCoins,
  onNavigateScreen,
  onReturnToWorld,
  onOpenShop,
  onOpenForensics,
  onOpenCharacters,
}) => {
  const [lastOrderBanner, setLastOrderBanner] = useState<string | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [mealsCount, setMealsCount] = useState<number>(0);
  const [omikujiDrawn, setOmikujiDrawn] = useState<boolean>(false);
  const [gachaSpins, setGachaSpins] = useState<number>(0);
  const [ownedToys, setOwnedToys] = useState<string[]>(() => loadOwnedToys());
  const [activeFestivalGame, setActiveFestivalGame] =
    useState<FestivalStallGameId | null>(null);
  const [activeToyGame, setActiveToyGame] = useState<ToyPlayGameId | null>(null);
  const [activeSportGame, setActiveSportGame] = useState<SportGameId | null>(null);
  const [eatingEffect, setEatingEffect] = useState<EatingEffectPayload | null>(null);

  const getToyGameId = (itemId: string): ToyPlayGameId =>
    TOY_STORE_MENU.find((t) => t.id === itemId)?.gameId || 'MINI_4WD';

  const playToyAudioPreview = (gameId: ToyPlayGameId) => {
    if (gameId === 'MINI_4WD') conanAudio.playToyRcZoom();
    else if (gameId === 'PLUSH_BOUNCE') conanAudio.playToySqueak();
    else if (gameId === 'BRICK_BUILD') conanAudio.playToyBrickSnap();
    else if (gameId === 'DRONE_FLIGHT') conanAudio.playToyDroneFly();
    else if (gameId === 'SOCCER_KICK' || gameId === 'SKATE_DASH') conanAudio.playToyKickBoom();
    else if (gameId === 'MECHA_SLASH' || gameId === 'YOYO_SPIN') conanAudio.playToyMechaLaser();
    else conanAudio.playToyGachaSpin();
  };

  const location = BEIKA_LOCATIONS.find((l) => l.id === locationId) || BEIKA_LOCATIONS[0];
  const isPoirot = location.id === 'LOC_POIROT';
  const isSushi = location.id === 'LOC_SUSHI_IROHA';
  const isFestival = location.id === 'LOC_FESTIVAL';
  const isJollibee = location.id === 'LOC_JOLLIBEE';
  const isToyStore = location.id === 'LOC_TOY_STORE';
  const isJapaneseRestaurant = location.id === 'LOC_JAPANESE_RESTAURANT';
  const isBeach = location.id === 'LOC_BEIKA_BEACH';
  const isSportsPark = location.id === 'LOC_SPORTS_PARK';
  const isDiningSpot =
    isPoirot || isSushi || isFestival || isJollibee || isToyStore || isJapaneseRestaurant || isBeach;
  const menuItems = isPoirot
    ? POIROT_MENU
    : isSushi
      ? SUSHI_MENU
      : isFestival
        ? FESTIVAL_MENU
        : isJollibee
          ? JOLLIBEE_MENU
          : isToyStore
            ? TOY_STORE_MENU
            : isJapaneseRestaurant
              ? JAPANESE_RESTAURANT_MENU
              : isBeach
                ? BEACH_MENU
                : [];

  const handleOrderDish = (item: MenuItem) => {
    setOrderError(null);
    if (item.price > conanCoins) {
      conanAudio.playDramaticShock();
      setOrderError(`Không đủ Xu Conan (cần ${item.price} xu). Bạn có thể chọn món miễn phí bên dưới!`);
      return;
    }

    const ok = onEatMeal(item.price, item.energyRestore, item.name);
    if (!ok) return;

    conanVoice.speak(item.speaker, item.reactionLine);
    setMealsCount((c) => c + 1);

    if (isToyStore) {
      const mappedGame = getToyGameId(item.id);
      playToyAudioPreview(mappedGame);
      setOwnedToys(addOwnedToy(item.id));
      setLastOrderBanner(
        `Đã mua ${item.name} (+${item.energyRestore}% tinh thần)! Đã cất vào Túi Đồ Chơi — bạn có thể chơi ngay hoặc mang ra Phố Beika thả chơi 3D!`
      );
      setActiveToyGame(mappedGame);
    } else {
      conanAudio.playEatCrunch();
      setEatingEffect({
        id: Date.now(),
        dishName: item.name,
        energyGain: item.energyRestore,
        reactionLine: item.reactionLine,
      });
      setLastOrderBanner(
        `Đã thưởng thức ${item.name} (+${item.energyRestore}% thể lực)! "${item.reactionLine}"`
      );
    }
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
    if (isFestival) return <PartyPopper className="w-6 h-6 text-rose-400" />;
    if (isJollibee) return <Drumstick className="w-6 h-6 text-yellow-400" />;
    if (isToyStore) return <Gamepad2 className="w-6 h-6 text-sky-400" />;
    if (isJapaneseRestaurant) return <UtensilsCrossed className="w-6 h-6 text-rose-400" />;
    if (isBeach) return <Waves className="w-6 h-6 text-sky-400" />;
    if (isSportsPark) return <Trophy className="w-6 h-6 text-emerald-400" />;
    if (location.id === 'LOC_AGASA_LAB') return <FlaskConical className="w-6 h-6 text-purple-400" />;
    if (location.id === 'LOC_TOKYO_TOWER') return <TowerControl className="w-6 h-6 text-cyan-400" />;
    if (location.id === 'LOC_KUDO_MANSION') return <Home className="w-6 h-6 text-sky-400" />;
    return <Building2 className="w-6 h-6 text-blue-400" />;
  };

  const handleFestivalGameReward = (
    coinsGain: number,
    energyGain: number,
    label: string
  ) => {
    if (coinsGain > 0) onEarnCoins?.(coinsGain);
    if (energyGain > 0) onEatMeal(0, energyGain, label);
    setLastOrderBanner(
      `${label}: Nhận thưởng +${coinsGain} Xu Conan & +${energyGain}% Thể lực!`
    );
  };

  const handleDrawOmikuji = () => {
    setOrderError(null);
    if (omikujiDrawn) {
      setOrderError('Bạn đã rút quẻ may mắn Omikuji trong lượt ghé lễ hội này rồi!');
      return;
    }
    setOmikujiDrawn(true);
    onEarnCoins?.(20);
    onEatMeal(0, 15, 'Quẻ May Mắn Omikuji');
    conanAudio.playEpiphany();
    conanVoice.speak('CONAN', 'Quẻ Đại Cát! Sự thật luôn chỉ có một!');
    setLastOrderBanner(
      'Rút được quẻ ĐẠI CÁT ("Trí tuệ sắc bén · Vạn sự hanh thông"): +20 Xu Conan & +15% Thể lực!'
    );
  };

  const handleSpinToyGacha = () => {
    setOrderError(null);
    if (gachaSpins >= 3) {
      setOrderError('Bạn đã quay hết 3 lượt Trứng Gacha may mắn trong lượt ghé tiệm này rồi!');
      return;
    }
    const prizes = [
      { title: 'Mô hình Siêu Xe Mini Vàng Ánh Kim', coins: 25, energy: 10 },
      { title: 'Móc khóa Kaito Kid Phiên Bản Hiếm', coins: 35, energy: 12 },
      { title: 'Mô hình Robot Biến Hình Beika Mecha', coins: 20, energy: 10 },
    ];
    const prize = prizes[gachaSpins % prizes.length];
    setGachaSpins((s) => s + 1);
    onEarnCoins?.(prize.coins);
    onEatMeal(0, prize.energy, prize.title);
    conanAudio.playEpiphany();
    conanVoice.speak('CONAN', `Trúng quả trứng Gacha ${prize.title}! Tuyệt vời quá!`);
    setLastOrderBanner(
      `Quay Gacha trúng "${prize.title}": +${prize.coins} Xu Conan & +${prize.energy}% Thể lực!`
    );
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
                onClick={onReturnToWorld}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all cursor-pointer active:scale-95 whitespace-nowrap"
              >
                <Navigation className="w-4 h-4 shrink-0" />
                <span>Ra Thế Giới Mở Beika</span>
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
                  <span className="font-mono tabular-nums">
                    {isToyStore ? `Đã chọn: ${mealsCount} món đồ chơi` : `Đã dùng: ${mealsCount} món`}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Dining Menu & Toy Shop Catalog Section */}
        {isDiningSpot && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                {isPoirot ? (
                  <Coffee className="w-5 h-5 text-amber-400" />
                ) : isFestival ? (
                  <PartyPopper className="w-5 h-5 text-rose-400" />
                ) : isJollibee ? (
                  <Drumstick className="w-5 h-5 text-yellow-400" />
                ) : isToyStore ? (
                  <Gamepad2 className="w-5 h-5 text-sky-400" />
                ) : (
                  <UtensilsCrossed className="w-5 h-5 text-red-400" />
                )}
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    {isPoirot
                      ? 'Thực Đơn Quán Cafe Poirot'
                      : isFestival
                        ? 'Gian Hàng Ẩm Thực & Trò Chơi Lễ Hội Matsuri'
                        : isJollibee
                          ? 'Thực Đơn Jollibee Chickenjoy Phố Beika'
                          : isToyStore
                            ? 'Kệ Đồ Chơi & Máy Gacha Beika Toy Kingdom'
                            : isJapaneseRestaurant
                              ? 'Thực Đơn Nhà Hàng Nhật Bản Sakura Tei'
                              : isBeach
                                ? 'Quầy Giải Khát & BBQ Bãi Biển Beika'
                                : 'Thực Đơn Quán Sushi Beika Iroha'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {isFestival
                      ? 'Thưởng thức món ăn lễ hội Nhật Bản, vớt cá vàng và rút quẻ may mắn Omikuji'
                      : isJollibee
                        ? 'Gà rán Chickenjoy giòn rụm, Gà sốt cay, Cơm bò băm, Bánh đào xoài và Mỳ Ý Jolly Spaghetti'
                        : isToyStore
                          ? 'Chọn xe đua Mini 4WD, gấu bông, bộ Lego hoặc quay Trứng Gacha may mắn nhận thưởng Xu Conan'
                          : isJapaneseRestaurant
                            ? 'Ramen Tonkotsu, Sashimi tổng hợp, Cơm lươn Unagi, Lẩu Sukiyaki, Tempura và Matcha Uji'
                            : isBeach
                              ? 'Dừa tươi lạnh, BBQ hải sản nướng bãi biển, đá bào nhiệt đới và nước ép miễn phí'
                              : 'Chọn món ăn và đồ uống để hồi phục thể lực tinh thần trước khi phá án'}
                  </p>
                </div>
              </div>

              <button
                onClick={onReturnToWorld}
                className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-900/60 hover:bg-emerald-800/80 border border-emerald-500/40 text-xs font-semibold text-emerald-200 cursor-pointer whitespace-nowrap"
              >
                <Car className="w-3.5 h-3.5" />
                <span>Ra Phố Lái Xe / Đi Bộ</span>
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

                      <div className="flex items-center gap-2">
                        {isToyStore && (
                          <button
                            type="button"
                            onClick={() => {
                              const g = getToyGameId(item.id);
                              playToyAudioPreview(g);
                              setActiveToyGame(g);
                            }}
                            className="px-3 py-2 rounded-lg text-xs font-bold bg-sky-500 hover:bg-sky-400 text-slate-950 transition-all cursor-pointer active:scale-95 whitespace-nowrap"
                          >
                            {ownedToys.includes(item.id) ? 'Chơi Đồ Chơi' : 'Chơi Thử Ngay'}
                          </button>
                        )}
                        <button
                          onClick={() => handleOrderDish(item)}
                          disabled={!canAfford}
                          className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer active:scale-95 whitespace-nowrap ${
                            canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                          }`}
                        >
                          {item.price === 0
                            ? isToyStore
                              ? 'Nhận & Chơi'
                              : 'Thưởng Thức Miễn Phí'
                            : isToyStore
                              ? 'Mua & Chơi'
                              : 'Gọi Món & Ăn'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {isToyStore && (
              <div className="p-4 bg-slate-950/85 border border-sky-500/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Gift className="w-4 h-4 text-sky-400" />
                    <span>Máy Quay Trứng Gacha Đồ Chơi (Gashapon)</span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Vặn cần quay lồng kính tương tác để nhận mô hình hiếm (+20~35 Xu Conan & +10~18% Thể lực). Lượt nhanh còn: {Math.max(0, 3 - gachaSpins)}/3.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      conanAudio.playToyGachaSpin();
                      setActiveToyGame('GACHA_MACHINE');
                    }}
                    className="px-3.5 py-2 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer active:scale-95 whitespace-nowrap"
                  >
                    Chơi Máy Quay Gacha
                  </button>
                  <button
                    onClick={handleSpinToyGacha}
                    disabled={gachaSpins >= 3}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer active:scale-95 whitespace-nowrap ${
                      gachaSpins < 3
                        ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {gachaSpins < 3 ? `Quay Nhanh (${3 - gachaSpins})` : 'Hết Quay Nhanh'}
                  </button>
                </div>
              </div>
            )}

            {isFestival && (
              <div className="space-y-3 pt-3 border-t border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">
                    Chơi Game Trực Tiếp Trên Từng Sạp Lễ Hội
                  </h3>
                  <span className="text-xs text-slate-400">
                    4 sạp tương tác · Tự điều khiển kiếm Xu & Thể lực
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <button
                    onClick={() => setActiveFestivalGame('GOLDFISH')}
                    className="p-3.5 bg-amber-950/35 hover:bg-amber-900/45 border border-amber-500/45 rounded-xl text-left transition-colors cursor-pointer space-y-1.5"
                  >
                    <Fish className="w-4 h-4 text-amber-400" />
                    <div className="text-xs font-bold text-white">Sạp Tự Vớt Cá Vàng</div>
                    <p className="text-[11px] text-slate-300">
                      Tự điều khiển vợt giấy vớt cá trong bể nước.
                    </p>
                  </button>

                  <button
                    onClick={() => setActiveFestivalGame('TAKOYAKI')}
                    className="p-3.5 bg-rose-950/35 hover:bg-rose-900/45 border border-rose-500/45 rounded-xl text-left transition-colors cursor-pointer space-y-1.5"
                  >
                    <UtensilsCrossed className="w-4 h-4 text-rose-400" />
                    <div className="text-xs font-bold text-white">Sạp Nướng Takoyaki</div>
                    <p className="text-[11px] text-slate-300">
                      Canh độ chín vàng giòn để lật bánh trên chảo gang.
                    </p>
                  </button>

                  <button
                    onClick={() => setActiveFestivalGame('KAKIGORI')}
                    className="p-3.5 bg-cyan-950/35 hover:bg-cyan-900/45 border border-cyan-500/45 rounded-xl text-left transition-colors cursor-pointer space-y-1.5"
                  >
                    <PartyPopper className="w-4 h-4 text-cyan-400" />
                    <div className="text-xs font-bold text-white">Sạp Đá Bào Kakigori</div>
                    <p className="text-[11px] text-slate-300">
                      Quay máy bào đá tuyết và rưới siro đúng đơn khách.
                    </p>
                  </button>

                  <button
                    onClick={() => setActiveFestivalGame('WANAGE')}
                    className="p-3.5 bg-violet-950/35 hover:bg-violet-900/45 border border-violet-500/45 rounded-xl text-left transition-colors cursor-pointer space-y-1.5"
                  >
                    <Sparkles className="w-4 h-4 text-violet-400" />
                    <div className="text-xs font-bold text-white">Sạp Mặt Nạ & Ném Vòng</div>
                    <p className="text-[11px] text-slate-300">
                      Căn hướng & nạp lực ném vòng tre trúng quà lễ hội.
                    </p>
                  </button>
                </div>

                <div className="p-4 bg-slate-950/85 border border-amber-500/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                      <PartyPopper className="w-4 h-4 text-rose-400" />
                      <span>Rút Quẻ May Mắn Omikuji & Pháo Hoa</span>
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Rút quẻ đầu mùa lễ hội tại Đền Matsuri (+20 Xu · +15% Thể lực).
                    </p>
                  </div>
                  <button
                    onClick={handleDrawOmikuji}
                    disabled={omikujiDrawn}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer active:scale-95 whitespace-nowrap shrink-0 ${
                      !omikujiDrawn
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {!omikujiDrawn ? 'Rút Quẻ Omikuji Ngay' : 'Đã Rút Quẻ Đại Cát'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Contextual Actions for Non-Dining Beika Locations */}
        {!isDiningSpot && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
            <h2 className="text-sm sm:text-base font-bold text-white">
              Hoạt Động Tại {location.name}
            </h2>

            {lastOrderBanner && (
              <div className="flex items-center gap-2.5 p-3 bg-emerald-950/50 border border-emerald-500/40 rounded-xl text-xs text-emerald-200 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{lastOrderBanner}</span>
              </div>
            )}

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

              {(location.id === 'LOC_TOKYO_TOWER' || location.id === 'LOC_BEIKA_SHRINE' || location.id === 'LOC_TOKYO_BAY_PIER') && (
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

              {location.id === 'LOC_BEIKA_MALL' && (
                <button
                  onClick={onOpenShop}
                  className="p-4 bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/50 rounded-xl text-left transition-all cursor-pointer space-y-1.5"
                >
                  <ShoppingBag className="w-5 h-5 text-amber-400" />
                  <div className="text-sm font-bold text-white">Gian Hàng Bảo Bối Thám Tử</div>
                  <p className="text-xs text-slate-400">
                    Mua sắm trang bị hỗ trợ phá án tại Beika Sky Mall.
                  </p>
                </button>
              )}

              {location.id === 'LOC_KUDO_MANSION' && (
                <>
                  <button
                    onClick={() => {
                      const ok = onEatMeal(0, 25, 'Trà & Sách tại Thư Viện Kudo');
                      if (ok) {
                        conanAudio.playEatCrunch();
                        conanVoice.speak(
                          'CONAN',
                          'Uống tách trà ấm trong thư viện nhà Kudo giúp đầu óc minh mẫn hẳn ra!'
                        );
                        setEatingEffect({
                          id: Date.now(),
                          dishName: 'Trà Ấm & Bánh Quy Thư Viện Kudo',
                          energyGain: 25,
                          reactionLine:
                            'Uống tách trà ấm trong thư viện nhà Kudo giúp đầu óc minh mẫn hẳn ra!',
                        });
                        setLastOrderBanner(
                          'Đã nghỉ ngơi và đọc hồ sơ trinh thám tại Thư viện Kudo (+25% thể lực)!'
                        );
                      }
                    }}
                    className="p-4 bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-sky-500/50 rounded-xl text-left transition-all cursor-pointer space-y-1.5"
                  >
                    <Home className="w-5 h-5 text-sky-400" />
                    <div className="text-sm font-bold text-white">
                      Thư Viện Kudo & Nghỉ Ngơi (+25% Thể Lực)
                    </div>
                    <p className="text-xs text-slate-400">
                      Nhâm nhi trà nóng, tra cứu kho sách trinh thám của bố Yusaku để hồi phục thể lực miễn phí.
                    </p>
                  </button>

                  <button
                    onClick={() => onNavigateScreen('EVIDENCE')}
                    className="p-4 bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-emerald-500/50 rounded-xl text-left transition-all cursor-pointer space-y-1.5"
                  >
                    <BookOpen className="w-5 h-5 text-emerald-400" />
                    <div className="text-sm font-bold text-white">Mở Sổ Tang Chứng</div>
                    <p className="text-xs text-slate-400">
                      Sắp xếp manh mối và đối chiếu chứng cứ vụ án trong phòng đọc yên tĩnh.
                    </p>
                  </button>

                  <button
                    onClick={onOpenCharacters}
                    className="p-4 bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/50 rounded-xl text-left transition-all cursor-pointer space-y-1.5"
                  >
                    <Sparkles className="w-5 h-5 text-amber-400" />
                    <div className="text-sm font-bold text-white">Đổi Nhân Vật Phá Án</div>
                    <p className="text-xs text-slate-400">
                      Chọn Conan, Kaito Kid, Heiji hoặc Haibara đồng hành điều tra.
                    </p>
                  </button>
                </>
              )}

            </div>
          </div>
        )}

        {/* Sports Park & Beach Direct Quick-Play Hub */}
        {(isBeach || isSportsPark) && (
          <div className="bg-slate-900/90 border border-emerald-500/40 rounded-2xl p-4 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-emerald-400" />
                  <span>Các Bộ Môn Thể Thao Ven Biển Beika</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Chọn trực tiếp môn thể thao muốn thi đấu để nhận Xu Conan & tăng thể lực
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {(
                [
                  { id: 'PICKLEBALL', title: 'Pickleball', desc: 'Đánh rally qua lưới Kitchen Zone' },
                  { id: 'SURFING', title: 'Lướt Sóng', desc: 'Cưỡi sóng biển & nhào lộn 360°' },
                  { id: 'SWIMMING', title: 'Bơi Lội', desc: 'Đua bơi sải Olympic 50m' },
                  { id: 'SOCCER', title: 'Bóng Đá', desc: 'Sút phạt đền 5 lượt ghi bàn' },
                  { id: 'DODGEBALL', title: 'Bóng Ném', desc: 'Né bóng đỏ & ném hạ 5 mục tiêu' },
                ] as const
              ).map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => {
                    conanAudio.playWhistle();
                    setActiveSportGame(sp.id);
                  }}
                  className="p-3.5 rounded-xl bg-slate-950/90 hover:bg-slate-800 border border-slate-700 hover:border-emerald-400 text-left transition-all cursor-pointer active:scale-95 space-y-1"
                >
                  <div className="text-sm font-bold text-white">{sp.title}</div>
                  <div className="text-[11px] text-slate-400 leading-snug">{sp.desc}</div>
                  <div className="text-[11px] font-bold text-emerald-400 pt-1">Chơi Ngay →</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Open World Exploration Banner */}
        <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono text-emerald-400 uppercase tracking-wider font-bold">
              DI CHUYỂN TRONG THẾ GIỚI MỞ BEIKA
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Ra ngoài đường phố để đi bộ hoặc lái siêu xe tới Nhà Hàng Nhật Bản Sakura Tei, Bãi Biển Beika và 5 sân thể thao ngoài trời.
            </p>
          </div>
          <button
            onClick={onReturnToWorld}
            className="self-start sm:self-auto flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all cursor-pointer active:scale-95 whitespace-nowrap"
          >
            <Car className="w-4 h-4" />
            <span>Quay Lại Đường Phố Beika</span>
          </button>
        </div>
      </div>

      {activeFestivalGame && (
        <FestivalGamesModal
          initialGame={activeFestivalGame}
          onClose={() => setActiveFestivalGame(null)}
          onReward={handleFestivalGameReward}
        />
      )}

      {activeToyGame && (
        <ToyGamesModal
          initialToy={activeToyGame}
          onClose={() => setActiveToyGame(null)}
          onReward={handleFestivalGameReward}
        />
      )}

      {activeSportGame && (
        <SportsGamesModal
          initialSport={activeSportGame}
          onClose={() => setActiveSportGame(null)}
          onReward={handleFestivalGameReward}
        />
      )}

      <EatingEffectOverlay
        effect={eatingEffect}
        onDismiss={() => setEatingEffect(null)}
      />
    </div>
  );
};
