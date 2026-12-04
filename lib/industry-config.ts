export type ClassificationLabel =
  | "POTENTIAL_LEAD"
  | "NOT_RELEVANT"
  | "UNCERTAIN";

export type ExtractionFieldType = "STRING" | "ARRAY";

export type ExtractionField = {
  key: string;
  label: string;
  type: ExtractionFieldType;
};

export type IndustryExample = {
  content: string;
  classification: ClassificationLabel;
  leadScore: number;
  reason: string;
  extracted: Readonly<Record<string, string | readonly string[] | null>>;
};

export type IndustryConfig = {
  code: string;
  name: string;
  goal: string;
  description: string;
  targetCustomer: string;
  positiveSignals: readonly string[];
  negativeSignals: readonly string[];
  extractionFields: readonly ExtractionField[];
  examples: readonly IndustryExample[];
  leadThreshold: number;
  promptVersion: string;
};

export const INDUSTRY_REGISTRY: Readonly<Record<string, IndustryConfig>> = {
  RENTAL: {
    code: "RENTAL",
    name: "Tìm phòng trọ",
    goal:
      "Tìm người đang có nhu cầu thuê phòng trọ cho bản thân hoặc người khác từ bài viết Facebook.",
    description: "Nhu cầu tìm, hỏi hoặc thuê phòng trọ.",
    targetCustomer:
      "Sinh viên, người đi làm, người độc thân, cặp đôi, gia đình hoặc người muốn ở ghép.",
    positiveSignals: [
      "Tìm/chào hỏi chỗ thuê",
      "Cần phòng cho bản thân hoặc người khác",
      "Hỏi xin giới thiệu phòng hoặc chỗ ở",
      "Tìm chỗ ở gần nơi làm việc/trường học hoặc ở khu vực cụ thể",
      "Có thể nêu ngân sách, thời gian chuyển vào, số người hoặc yêu cầu phòng",
    ],
    negativeSignals: [
      "Chủ nhà đăng cho thuê",
      "Môi giới tìm khách thuê",
      "Quảng cáo dịch vụ/phòng cho thuê",
      "Bài không liên quan hoặc không thể xác định ý định",
    ],
    extractionFields: [
      { key: "need", label: "Nhu cầu", type: "STRING" },
      { key: "area", label: "Khu vực", type: "STRING" },
      { key: "budget", label: "Ngân sách", type: "STRING" },
      { key: "moveInTime", label: "Thời gian vào ở", type: "STRING" },
      { key: "occupants", label: "Số người", type: "STRING" },
      { key: "gender", label: "Giới tính", type: "STRING" },
      { key: "requirements", label: "Yêu cầu phòng", type: "ARRAY" },
      { key: "contact", label: "Liên hệ", type: "STRING" },
    ],
    examples: [
      {
        content: "Em cần tìm phòng 2tr ở Quận 12 ạ.",
        classification: "POTENTIAL_LEAD",
        leadScore: 90,
        reason: "Người viết đang tìm thuê phòng và nêu khu vực, ngân sách.",
        extracted: {
          need: "Tìm thuê phòng",
          area: "Quận 12",
          budget: "2 triệu",
          moveInTime: null,
          occupants: null,
          gender: null,
          requirements: [],
          contact: null,
        },
      },
      {
        content:
          "Em cần tìm trọ Quận 12 hoặc Gò Vấp gần CVPMQT, khoảng 5tr cho 4 người.",
        classification: "POTENTIAL_LEAD",
        leadScore: 90,
        reason: "Người viết đang tìm thuê và nêu nhiều khu vực, ngân sách, số người.",
        extracted: {
          need: "Tìm thuê phòng trọ",
          area: "Quận 12, Gò Vấp, gần CVPMQT",
          budget: "Khoảng 5 triệu",
          moveInTime: null,
          occupants: "4 người",
          gender: null,
          requirements: [],
          contact: null,
        },
      },
      {
        content: "Có ai biết phòng nào giá mềm không? Giới thiệu giúp em với.",
        classification: "POTENTIAL_LEAD",
        leadScore: 85,
        reason: "Đang xin giới thiệu chỗ thuê; thiếu thông tin không làm mất ý định.",
        extracted: {
          need: "Tìm phòng giá phù hợp",
          area: null,
          budget: "Giá mềm",
          moveInTime: null,
          occupants: null,
          gender: null,
          requirements: [],
          contact: null,
        },
      },
      {
        content:
          "Em tìm phòng 4tr, phòng gì cũng được nhưng cần chỗ sạc xe điện.",
        classification: "POTENTIAL_LEAD",
        leadScore: 85,
        reason: "Đang tìm phòng và nêu một yêu cầu cụ thể.",
        extracted: {
          need: "Tìm phòng",
          area: null,
          budget: "4 triệu",
          moveInTime: null,
          occupants: null,
          gender: null,
          requirements: ["Chỗ sạc xe điện"],
          contact: null,
        },
      },
      {
        content: "Cho thuê phòng có gác, máy lạnh, giá 3 triệu/tháng.",
        classification: "NOT_RELEVANT",
        leadScore: 5,
        reason: "Người viết đang quảng cáo phòng cho thuê.",
        extracted: {
          need: null,
          area: null,
          budget: null,
          moveInTime: null,
          occupants: null,
          gender: null,
          requirements: [],
          contact: null,
        },
      },
      {
        content:
          "Bên em còn nhiều phòng trọ, hỗ trợ tìm phòng và xem phòng, gọi để được tư vấn.",
        classification: "NOT_RELEVANT",
        leadScore: 5,
        reason: "Người viết là môi giới đang tìm khách thuê.",
        extracted: {
          need: null,
          area: null,
          budget: null,
          moveInTime: null,
          occupants: null,
          gender: null,
          requirements: [],
          contact: null,
        },
      },
    ],
    leadThreshold: 70,
    promptVersion: "rental-v7",
  },
  WEDDING: {
    code: "WEDDING",
    name: "Dịch vụ cưới hỏi",
    goal:
      "Tìm người có nhu cầu đặt dịch vụ cưới, trang trí gia tiên, mâm quả hoặc dạm ngõ.",
    description: "Nhu cầu tổ chức hoặc chuẩn bị đám cưới.",
    targetCustomer:
      "Cô dâu/chú rể, gia đình và người đang lên kế hoạch cho đám cưới.",
    positiveSignals: [
      "Tìm nhà cung cấp/trang trí",
      "Hỏi giá dịch vụ cưới",
      "Cần mâm quả, gia tiên, hoa cưới hoặc dịch vụ liên quan",
      "Nêu ngày tổ chức và khu vực",
    ],
    negativeSignals: [
      "Nhà cung cấp tự quảng cáo",
      "Môi giới dịch vụ cưới tìm khách",
      "Bài không liên quan",
    ],
    extractionFields: [
      { key: "need", label: "Nhu cầu", type: "STRING" },
      { key: "area", label: "Khu vực", type: "STRING" },
      { key: "eventDate", label: "Ngày sự kiện", type: "STRING" },
      { key: "budget", label: "Ngân sách", type: "STRING" },
      { key: "services", label: "Dịch vụ", type: "ARRAY" },
      { key: "guestCount", label: "Số khách", type: "STRING" },
      { key: "contact", label: "Liên hệ", type: "STRING" },
    ],
    examples: [
      {
        content: "Mình cần tìm dịch vụ trang trí gia tiên ở Bình Dương.",
        classification: "POTENTIAL_LEAD",
        leadScore: 85,
        reason: "Người viết đang tìm một dịch vụ thuộc profile.",
        extracted: {
          need: "Trang trí gia tiên",
          area: "Bình Dương",
          eventDate: null,
          budget: null,
          services: ["Trang trí gia tiên"],
          guestCount: null,
          contact: null,
        },
      },
      {
        content: "Nhận trang trí gia tiên trọn gói, inbox để được báo giá.",
        classification: "NOT_RELEVANT",
        leadScore: 5,
        reason: "Người viết đang quảng cáo/cung cấp dịch vụ.",
        extracted: {
          need: null,
          area: null,
          eventDate: null,
          budget: null,
          services: [],
          guestCount: null,
          contact: null,
        },
      },
    ],
    leadThreshold: 70,
    promptVersion: "wedding-v5",
  },
  REAL_ESTATE: {
    code: "REAL_ESTATE",
    name: "Bất động sản",
    goal:
      "Tìm người có nhu cầu mua, bán hoặc thuê bất động sản.",
    description: "Mua, bán, cho thuê và tìm thuê nhà đất/căn hộ.",
    targetCustomer:
      "Người mua nhà/đất/căn hộ, người thuê bất động sản hoặc người cần tư vấn.",
    positiveSignals: [
      "Tìm mua/bán/thuê bất động sản",
      "Hỏi thông tin dự án hoặc khu vực",
      "Nêu ngân sách hoặc nhu cầu cụ thể",
      "Đang cần tư vấn giao dịch",
    ],
    negativeSignals: [
      "Chủ sở hữu/môi giới đăng tin rao bán hoặc cho thuê",
      "Quảng cáo dự án/chính sách môi giới",
      "Bài không liên quan",
    ],
    extractionFields: [
      { key: "need", label: "Nhu cầu", type: "STRING" },
      { key: "transactionType", label: "Loại giao dịch", type: "STRING" },
      { key: "propertyType", label: "Loại bất động sản", type: "STRING" },
      { key: "area", label: "Khu vực", type: "STRING" },
      { key: "budget", label: "Ngân sách", type: "STRING" },
      { key: "moveInTime", label: "Thời gian", type: "STRING" },
      { key: "contact", label: "Liên hệ", type: "STRING" },
    ],
    examples: [
      {
        content: "Tôi đang tìm mua căn hộ ở Thủ Đức, ngân sách khoảng 3 tỷ.",
        classification: "POTENTIAL_LEAD",
        leadScore: 85,
        reason: "Người viết đang tìm mua bất động sản và có tiêu chí cụ thể.",
        extracted: {
          need: "Tìm mua căn hộ",
          transactionType: "Mua",
          propertyType: "Căn hộ",
          area: "Thủ Đức",
          budget: "Khoảng 3 tỷ",
          moveInTime: null,
          contact: null,
        },
      },
      {
        content: "Chính chủ bán nhà phố, liên hệ để xem nhà.",
        classification: "NOT_RELEVANT",
        leadScore: 5,
        reason: "Người viết đang quảng cáo bất động sản.",
        extracted: {
          need: null,
          transactionType: null,
          propertyType: null,
          area: null,
          budget: null,
          moveInTime: null,
          contact: null,
        },
      },
    ],
    leadThreshold: 70,
    promptVersion: "real-estate-v5",
  },
};

export const ACTIVE_INDUSTRY = INDUSTRY_REGISTRY.RENTAL;

export function getIndustry(code: string): IndustryConfig {
  const profile = INDUSTRY_REGISTRY[code];
  if (!profile) {
    throw new Error(`Ngành nghề "${code}" chưa được đăng ký`);
  }
  return profile;
}
