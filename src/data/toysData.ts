export type ToyPlayGameId =
  | 'MINI_4WD'
  | 'DRONE_FLIGHT'
  | 'PLUSH_BOUNCE'
  | 'BRICK_BUILD'
  | 'GACHA_MACHINE'
  | 'SOCCER_KICK'
  | 'SKATE_DASH'
  | 'MECHA_SLASH'
  | 'YOYO_SPIN';

export interface ToyCatalogItem {
  id: string;
  gameId: ToyPlayGameId;
  shortLabel: string;
  name: string;
  subtitle: string;
  description: string;
  price: number;
  energyRestore: number;
  reactionLine: string;
  speaker: 'CONAN' | 'AGASA' | 'KOGORO_NORMAL';
  accentColor: string;
}

export const OWNED_TOYS_STORAGE_KEY = 'beika_owned_toys';

export const TOY_STORE_MENU: ToyCatalogItem[] = [
  {
    id: 'TOY_MINI_4WD',
    gameId: 'MINI_4WD',
    shortLabel: 'Xe Mini 4WD',
    name: 'Xe Đua Điều Khiển Mini 4WD Beika',
    subtitle: 'Tốc độ cao · Chạy mượt trên đường đua & phố Beika',
    description:
      'Mẫu xe đua mini 4WD bánh gai bám đường kèm bộ pin sạc siêu bền dành cho fan tốc độ.',
    price: 25,
    energyRestore: 26,
    reactionLine:
      'Chiếc Mini 4WD này bứt tốc cực ngọt! Mang ra phố Beika cho chạy đua luôn mới đã!',
    speaker: 'CONAN',
    accentColor: '#ef4444',
  },
  {
    id: 'TOY_SOCCER_BELT',
    gameId: 'SOCCER_KICK',
    shortLabel: 'Bóng Đá Nhí',
    name: 'Bóng Đá Siêu Phẩm & Đai Thắt Lưng Agasa',
    subtitle: 'Sút xoáy siêu thanh · Chơi sút phạt ngoài phố',
    description:
      'Trái bóng đàn hồi phát sáng kết hợp đai thắt lưng phóng bóng mini giúp tung cú sút uy lực.',
    price: 18,
    energyRestore: 25,
    reactionLine:
      'Có quả bóng này ra phố tập sút xoáy chuẩn như sút hạ hung thủ luôn!',
    speaker: 'CONAN',
    accentColor: '#10b981',
  },
  {
    id: 'TOY_TURBO_SKATE',
    gameId: 'SKATE_DASH',
    shortLabel: 'Ván Trượt',
    name: 'Ván Trượt Phản Lực Năng Lượng Mặt Trời',
    subtitle: 'Lướt phố cực nhanh · Xoay vòng 360 độ',
    description:
      'Mô hình ván trượt turbo gắn động cơ phản lực mini phía sau tạo vệt sáng xanh rực.',
    price: 32,
    energyRestore: 32,
    reactionLine:
      'Ván trượt phản lực của Tiến sĩ Agasa chạy lướt gió êm ru luôn!',
    speaker: 'CONAN',
    accentColor: '#06b6d4',
  },
  {
    id: 'TOY_MECHA_ROBOT',
    gameId: 'MECHA_SLASH',
    shortLabel: 'Robot Mecha',
    name: 'Robot Chiến Giáp Biến Hình Beika Mecha',
    subtitle: 'Kiếm năng lượng · Giáp hợp kim sáng bóng',
    description:
      'Mô hình chiến binh robot khớp linh hoạt trang bị kiếm ánh sáng và động cơ phản lực sau lưng.',
    price: 40,
    energyRestore: 38,
    reactionLine:
      'Con Robot Beika Mecha này oai phong thật sự! Bọn Genta nhìn thấy chắc mê tít!',
    speaker: 'CONAN',
    accentColor: '#8b5cf6',
  },
  {
    id: 'TOY_YOYO_LIGHT',
    gameId: 'YOYO_SPIN',
    shortLabel: 'Yoyo Sáng',
    name: 'Con Quay Yoyo Phát Sáng Đêm Tokyo',
    subtitle: 'Phát sáng cầu vồng · Biểu diễn vòng xoáy ánh sáng',
    description:
      'Con quay Yoyo hợp kim có vòng LED đổi màu rực rỡ mỗi khi vung dây quay tốc độ cao.',
    price: 15,
    energyRestore: 20,
    reactionLine:
      'Quay Yoyo phát sáng ban đêm tạo vòng tròn ánh sáng nhìn ảo diệu ghê!',
    speaker: 'CONAN',
    accentColor: '#ec4899',
  },
  {
    id: 'TOY_PLUSH_DUO',
    gameId: 'PLUSH_BOUNCE',
    shortLabel: 'Thú Bông',
    name: 'Gấu Bông Thám Tử Conan & Kaito Kid',
    subtitle: 'Phiên bản giới hạn Beika Toy Kingdom',
    description:
      'Cặp thú bông siêu mềm mịn mặc vest thám tử xanh và áo choàng trắng của Siêu Trộm Kid.',
    price: 22,
    energyRestore: 24,
    reactionLine:
      'Haha, gấu bông Kaito Kid có cả kính đơn nhìn ngộ nghĩnh ghê! Mang theo dạo phố cực vui!',
    speaker: 'CONAN',
    accentColor: '#3b82f6',
  },
  {
    id: 'TOY_BRICK_SET',
    gameId: 'BRICK_BUILD',
    shortLabel: 'Xếp Hình Brick',
    name: 'Bộ Xếp Hình Văn Phòng Thám Tử 1200 Mảnh',
    subtitle: 'Lắp ráp mô hình thu nhỏ Phố Beika',
    description:
      'Hộp gạch lắp ghép chi tiết mô phỏng tòa nhà Văn phòng Thám tử Mouri và quán Cafe Poirot.',
    price: 30,
    energyRestore: 30,
    reactionLine:
      'Lắp ghép từng mảnh nhỏ thế này rèn khả năng quan sát tỉ mỉ cực tốt luôn!',
    speaker: 'CONAN',
    accentColor: '#f59e0b',
  },
  {
    id: 'TOY_MINI_DRONE',
    gameId: 'DRONE_FLIGHT',
    shortLabel: 'Drone Mini',
    name: 'Máy Bay Drone Trinh Sát Mini',
    subtitle: 'Quay góc rộng · Đèn LED & quét laser ngoài phố',
    description:
      'Drone cánh quạt bảo vệ an toàn có đèn LED xanh đỏ giúp quan sát từ trên cao.',
    price: 35,
    energyRestore: 34,
    reactionLine:
      'Thả chiếc Drone này bay theo mình tuần tra ngoài phố Beika thì siêu ngầu luôn!',
    speaker: 'CONAN',
    accentColor: '#38bdf8',
  },
  {
    id: 'TOY_BADGE_FREE',
    gameId: 'GACHA_MACHINE',
    shortLabel: 'Huy Hiệu Nhí',
    name: 'Huy Hiệu Đội Thám Tử Nhí Phiên Bản Kỷ Niệm',
    subtitle: 'Quà Tặng Miễn Phí Tại Beika Toy Kingdom',
    description:
      'Chiếc huy hiệu lấp lánh tặng miễn phí cho các bạn nhỏ ghé thăm thiên đường đồ chơi Beika.',
    price: 0,
    energyRestore: 15,
    reactionLine:
      'Cảm ơn cô chủ tiệm đồ chơi! Huy hiệu Đội Thám Tử Nhí sáng loáng luôn!',
    speaker: 'CONAN',
    accentColor: '#facc15',
  },
];

export function loadOwnedToys(): string[] {
  try {
    const raw = localStorage.getItem(OWNED_TOYS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function addOwnedToy(toyId: string): string[] {
  const current = loadOwnedToys();
  if (current.includes(toyId)) return current;
  const next = [...current, toyId];
  try {
    localStorage.setItem(OWNED_TOYS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}
