/**
 * Quy tắc dự kiến cho BK 262, suy luận từ workbook kỳ 261.
 * Chưa được xác nhận là quy chế chính thức của kỳ 262.
 */
export const TEACHING_WORKLOAD_RULES = {
  version: "262-estimated-from-261",
  sourceSemester: "261",
  lecture: {
    englishOrGraduateFactor: 1.5,
    undergraduateFactor: 1,
    largeClassStart: 40,
    largeClassCap: 120,
    largeClassDivisor: 160,
    productivityStart: 120,
    productivityDivisor: 120,
  },
  exercise: {
    baseDivisor: 2,
    largeClassStart: 40,
    largeClassCap: 120,
    largeClassDivisor: 320,
    productivityStart: 120,
    productivityDivisor: 240,
  },
  laboratory: {
    baseDivisor: 2,
    largeClassStart: 15,
    largeClassCap: 40,
    largeClassDivisor: 100,
    productivityStart: 40,
    productivityDivisor: 1200,
  },
  assignment: {
    baseStudentCap: 60,
    baseDivisor: 180,
    largeClassStart: 60,
    largeClassCap: 90,
    largeClassDivisor: 180,
    productivityStart: 90,
    productivityDivisor: 180,
  },
  project: {
    baseStudentCap: 20,
    baseDivisor: 60,
    largeClassStart: 20,
    largeClassCap: 30,
    largeClassDivisor: 60,
    productivityStart: 30,
    productivityDivisor: 90,
  },
} as const
