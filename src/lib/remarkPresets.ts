export interface RemarkPresetGroup {
  positive: readonly string[];
  negative: readonly string[];
}

export const ATTITUDE_PRESETS: RemarkPresetGroup = {
  positive: [
    'Hardworking and dedicated',
    'Curious and eager to learn',
    'Shows keen interest in classwork',
    'Always attentive during lessons',
    'Self-motivated and independent',
    'Enthusiastic and active learner',
    'Shows steady improvement',
    'Organised and well-prepared',
    'Completes assignments promptly',
    'Positive and confident towards learning',
  ],
  negative: [
    'Easily distracted during lessons',
    'Needs encouragement to stay focused',
    'Irregular in completing assignments',
    'Shows passive attitude towards classwork',
    'Needs to put in more effort',
  ],
};

export const CONDUCT_PRESETS: RemarkPresetGroup = {
  positive: [
    'Respectful and well-behaved',
    'Polite and obedient to teachers',
    'Neat, orderly, and punctual',
    'Honest and trustworthy',
    'Friendly and cooperates well with peers',
    'Shows good leadership qualities',
    'Calm and self-disciplined',
    'Helpful and considerate to others',
    'Complies with school rules at all times',
    'Exemplary character in class',
  ],
  negative: [
    'Talkative during class lessons',
    'Sometimes disobedient to instructions',
    'Needs to improve on punctuality',
    'Occasionally disrupts other learners',
    'Needs closer supervision in class',
  ],
};

export const INTEREST_PRESETS: RemarkPresetGroup = {
  positive: [
    'Reading and storytelling',
    'Mathematics and problem-solving',
    'Science and practical experiments',
    'Sports and physical activities',
    'Music, singing, and dancing',
    'Drawing, painting, and creative arts',
    'Debates and public speaking',
    'Computing and technology',
    'Group work and leadership activities',
    'Gardening and environmental care',
  ],
  negative: [
    'Shows low interest in reading',
    'Hesitant to join group activities',
    'Needs motivation in practical work',
    'Reluctant to participate in class discussions',
    'Easily loses interest in long tasks',
  ],
};

export const DEFAULT_REMARK_PRESETS: {
  attitude: RemarkPresetGroup;
  conduct: RemarkPresetGroup;
  interest: RemarkPresetGroup;
} = {
  attitude: ATTITUDE_PRESETS,
  conduct: CONDUCT_PRESETS,
  interest: INTEREST_PRESETS,
};

export const CUSTOM_REMARK_VALUE = '__custom__';

export function isPresetValue(
  value: string,
  group: { positive: readonly string[]; negative: readonly string[] },
): boolean {
  if (!value) return false;
  return group.positive.includes(value) || group.negative.includes(value);
}
