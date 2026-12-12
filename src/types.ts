export type FontId = 'nunito' | 'franklin' | 'baskerville' | 'caveat';
export type Align = 'left' | 'center' | 'right';
export type VAlign = 'top' | 'middle' | 'bottom';
export type MarkId = 'none' | 'tree' | 'star' | 'snowflake';

export type Token =
  | { type: 'field'; header: string }
  | { type: 'text'; value: string };

export type LabelLine = {
  id: string;
  tokens: Token[];
  bold: boolean;
  italic: boolean;
};

export type Layout = {
  fontId: FontId;
  fontSize: number;
  align: Align;
  valign: VAlign;
  lineSpacing: number;
  paddingIn: number;
  lines: LabelLine[];
  icon: MarkId;
};

export type Face = 'regular' | 'bold' | 'italic' | 'boldItalic';
