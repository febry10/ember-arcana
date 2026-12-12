// Ember Arcana — everything the player sees, drawn on one canvas.
// Every screen (title, map, combat, reward, rest, treasure, victory, defeat) is
// painted here from the game state, and every clickable thing registers a hit area
// the input layer routes clicks to. No images: art is shapes + palette, drawn in code.

import { VIEW, COLORS, COMBAT, CARD, MAP } from './config.js';
import { getCard, typeLabel } from './cards.js';
import { intentText } from './enemies.js';
import { nodeLabel } from './map.js';
import { enemySlot } from './combat.js';
import { addHitArea } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_MAP = 'map';
export const SCREEN_COMBAT = 'combat';
export const SCREEN_REWARD = 'reward';
export const SCREEN_REST = 'rest';
export const SCREEN_TREASURE = 'treasure';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_DEFEAT = 'defeat';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', bold = false, font = 'Georgia, serif') {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, size, color, lineHeight) {
  ctx.fillStyle = color;
  ctx.font = `${size}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  const startY = y - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((l, i) => ctx.fillText(l, x, startY + i * lineHeight));
  return lines.length;
}

/** A small flame glyph, drawn in code, used on cards and the title. */
function flame(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.bezierCurveTo(8, -6, 12, 0, 10, 8);
  ctx.bezierCurveTo(8, 14, -8, 14, -10, 8);
  ctx.bezierCurveTo(-12, 0, -8, -6, 0, -14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.bezierCurveTo(4, 0, 6, 3, 5, 8);
  ctx.bezierCurveTo(4, 11, -4, 11, -5, 8);
  ctx.bezierCurveTo(-6, 3, -4, 0, 0, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function shieldGlyph(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(10, -8);
  ctx.lineTo(10, 2);
  ctx.bezierCurveTo(10, 10, 4, 14, 0, 16);
  ctx.bezierCurveTo(-4, 14, -10, 10, -10, 2);
  ctx.lineTo(-10, -8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function starGlyph(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? 14 * s : 6 * s;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The ember background: dark gradient, drifting sparks, faint spire silhouette. */
function drawBackground(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, COLORS.bgTop);
  grad.addColorStop(0.55, COLORS.bgMid);
  grad.addColorStop(1, COLORS.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Spire silhouette.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.moveTo(560, 800);
  ctx.lineTo(620, 180);
  ctx.lineTo(640, 120);
  ctx.lineTo(660, 180);
  ctx.lineTo(720, 800);
  ctx.closePath();
  ctx.fill();
  // Drifting embers.
  for (let i = 0; i < 40; i += 1) {
    const px = ((i * 137.5) % VIEW.width);
    const py = VIEW.height - (((i * 89.3 + time * (12 + (i % 5) * 6)) % (VIEW.height + 40)) - 20);
    const a = 0.25 + 0.45 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.fillStyle = i % 3 === 0 ? `rgba(255,179,71,${a})` : `rgba(255,122,47,${a})`;
    const s = 1.5 + (i % 3);
    ctx.fillRect(px, py, s, s);
  }
}

/** Top status bar: title, floor, gold, HP. */
function drawTopBar(ctx, run) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, VIEW.width, 56);
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(0, 56, VIEW.width, 2);
  text(ctx, 'EMBER ARCANA', 24, 30, 22, COLORS.emberBright, 'left', true);
  text(ctx, `Floor ${run.floor} / 8`, 300, 30, 16, COLORS.muted, 'left');
  text(ctx, `Gold ${run.gold}`, 470, 30, 16, COLORS.gold, 'left', true);
  // HP bar.
  ctx.fillStyle = COLORS.hpDark;
  roundRect(ctx, 640, 14, 240, 26, 6);
  ctx.fill();
  ctx.fillStyle = COLORS.hp;
  const w = Math.max(0, (run.hp / run.maxHp) * 236);
  if (w > 0) { roundRect(ctx, 642, 16, w, 22, 5); ctx.fill(); }
  text(ctx, `HP ${run.hp} / ${run.maxHp}`, 760, 28, 15, COLORS.bone, 'center', true);
  // Deck + relics.
  text(ctx, `Deck ${run.deck.length}`, 895, 30, 15, COLORS.muted, 'left');
  if (run.relics.length > 0) {
    text(ctx, `Relics: ${run.relics.map((r) => r.name).join(', ')}`, 985, 30, 13, COLORS.gold, 'left');
  }
}

/** A hit-point bar with a number, drawn over a creature. */
function hpBar(ctx, x, y, w, hp, maxHp, block) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x - w / 2, y, w, 14, 4);
  ctx.fill();
  ctx.fillStyle = COLORS.hp;
  const fill = Math.max(0, (hp / maxHp) * (w - 4));
  if (fill > 0) { roundRect(ctx, x - w / 2 + 2, y + 2, fill, 10, 3); ctx.fill(); }
  text(ctx, `${hp} / ${maxHp}`, x, y + 7, 11, COLORS.bone, 'center', true, 'system-ui, sans-serif');
  if (block > 0) {
    shieldGlyph(ctx, x - w / 2 - 16, y + 7, 0.9, COLORS.block);
    text(ctx, String(block), x - w / 2 - 16, y + 7, 11, COLORS.bone, 'center', true, 'system-ui, sans-serif');
  }
}

/** The intent bubble over an enemy: icon + number, readable before the hit. */
function drawIntent(ctx, enemy) {
  const move = enemy.def.moves[enemy.moveIndex % enemy.def.moves.length];
  const slot = enemySlot(enemy.slot, enemyCountFor(enemy));
  const y = slot.y - 168;
  const label = intentText(move);
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  roundRect(ctx, slot.x - 62, y - 18, 124, 36, 18);
  ctx.fill();
  ctx.strokeStyle = COLORS.emberBright;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  let icon = '⚔';
  if (move.kind === 'block') icon = '🛡';
  else if (move.kind === 'buff') icon = '▲';
  else if (move.kind === 'debuff') icon = '☠';
  text(ctx, `${icon} ${label}`, slot.x, y + 1, 15, COLORS.bone, 'center', true, 'system-ui, sans-serif');
  return slot;
}

// The renderer needs the enemy count for slot math; set by drawCombat each frame.
let enemyCount = 1;
function enemyCountFor() { return enemyCount; }

/** One enemy, drawn in code from its shape name and palette. */
function drawEnemy(ctx, enemy, time) {
  const slot = enemySlot(enemy.slot, enemyCount);
  const [main, dark, accent] = enemy.def.palette;
  const bob = Math.sin(time * 1.4 + enemy.slot * 2) * 4;
  const x = slot.x;
  const y = slot.y + bob;
  ctx.fillStyle = COLORS.enemyShadow;
  ctx.beginPath();
  ctx.ellipse(x, slot.y + 62, 62, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  if (enemy.def.shape === 'imp') {
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(-22, -18); ctx.lineTo(-34, -44); ctx.lineTo(-10, -28); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(22, -18); ctx.lineTo(34, -44); ctx.lineTo(10, -28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = main;
    ctx.beginPath(); ctx.ellipse(0, 0, 34, 38, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-12, -8, 7, 0, Math.PI * 2); ctx.arc(12, -8, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a0b16';
    ctx.beginPath(); ctx.arc(-11, -8, 3.5, 0, Math.PI * 2); ctx.arc(13, -8, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-10, 16); ctx.quadraticCurveTo(0, 24, 10, 16); ctx.stroke();
    flame(ctx, 0, -46, 0.9, accent);
  } else if (enemy.def.shape === 'hound') {
    ctx.fillStyle = main;
    ctx.beginPath(); ctx.ellipse(0, 8, 46, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(-34, -6); ctx.lineTo(-44, -30); ctx.lineTo(-26, -14); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-20, -6); ctx.lineTo(-26, -30); ctx.lineTo(-10, -12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = main;
    ctx.beginPath(); ctx.arc(-30, -4, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(-44, 2, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-34, -10, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a0b16';
    ctx.beginPath(); ctx.arc(-33, -10, 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(44, 0); ctx.quadraticCurveTo(62, -14, 58, -30); ctx.stroke();
    ctx.strokeStyle = main; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-30, 30); ctx.lineTo(-30, 52); ctx.moveTo(30, 30); ctx.lineTo(30, 52); ctx.stroke();
  } else if (enemy.def.shape === 'wraith') {
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.moveTo(-30, 40);
    ctx.lineTo(-30, -10);
    ctx.bezierCurveTo(-30, -40, 30, -40, 30, -10);
    ctx.lineTo(30, 40);
    ctx.lineTo(15, 28); ctx.lineTo(0, 42); ctx.lineTo(-15, 28);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(-11, -8, 6, 9, 0, 0, Math.PI * 2); ctx.ellipse(11, -8, 6, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(-11, -8, 2.5, 0, Math.PI * 2); ctx.arc(11, -8, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-6, 14); ctx.quadraticCurveTo(0, 18, 6, 14); ctx.stroke();
  } else if (enemy.def.shape === 'fiend') {
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(-30, -10); ctx.quadraticCurveTo(-58, -34, -52, -58); ctx.quadraticCurveTo(-30, -44, -24, -20); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(30, -10); ctx.quadraticCurveTo(58, -34, 52, -58); ctx.quadraticCurveTo(30, -44, 24, -20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = main;
    ctx.beginPath(); ctx.ellipse(0, 4, 32, 36, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.moveTo(-16, -26); ctx.lineTo(-8, -44); ctx.lineTo(-2, -26); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(16, -26); ctx.lineTo(8, -44); ctx.lineTo(2, -26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-11, -6, 6, 0, Math.PI * 2); ctx.arc(11, -6, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a0b16';
    ctx.beginPath(); ctx.arc(-11, -6, 3, 0, Math.PI * 2); ctx.arc(11, -6, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(-6, 16); ctx.lineTo(0, 22); ctx.lineTo(6, 16); ctx.lineTo(3, 16); ctx.lineTo(0, 19); ctx.lineTo(-3, 16); ctx.closePath(); ctx.fill();
  } else if (enemy.def.shape === 'serpent') {
    ctx.strokeStyle = main; ctx.lineWidth = 26; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-52, 30);
    ctx.bezierCurveTo(-20, -10, 20, 50, 52, -6);
    ctx.stroke();
    ctx.strokeStyle = dark; ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(-52, 30);
    ctx.bezierCurveTo(-20, -10, 20, 50, 52, -6);
    ctx.stroke();
    ctx.strokeStyle = main; ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(-52, 30);
    ctx.bezierCurveTo(-20, -10, 20, 50, 40, 4);
    ctx.stroke();
    ctx.fillStyle = main;
    ctx.beginPath(); ctx.arc(56, -14, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(62, -20, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a0b16';
    ctx.beginPath(); ctx.arc(63, -20, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.moveTo(74, -10); ctx.lineTo(84, -6); ctx.lineTo(74, -4); ctx.closePath(); ctx.fill();
  } else if (enemy.def.shape === 'golem') {
    ctx.fillStyle = dark;
    roundRect(ctx, -34, -6, 68, 56, 10); ctx.fill();
    ctx.fillStyle = main;
    roundRect(ctx, -30, -38, 60, 40, 10); ctx.fill();
    ctx.fillStyle = main;
    ctx.beginPath(); ctx.arc(0, -52, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(-7, -54, 3.5, 0, Math.PI * 2); ctx.arc(7, -54, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-18, -30); ctx.lineTo(-6, -18); ctx.lineTo(-14, -8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, -34); ctx.lineTo(6, -22); ctx.stroke();
    ctx.fillStyle = dark;
    roundRect(ctx, -52, -30, 18, 44, 6); ctx.fill();
    roundRect(ctx, 34, -30, 18, 44, 6); ctx.fill();
  } else if (enemy.def.shape === 'king') {
    ctx.fillStyle = '#3d0a14';
    ctx.beginPath(); ctx.moveTo(-34, 56); ctx.lineTo(-26, -20); ctx.lineTo(26, -20); ctx.lineTo(34, 56); ctx.closePath(); ctx.fill();
    ctx.fillStyle = main;
    ctx.beginPath(); ctx.ellipse(0, -34, 26, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-22, -52); ctx.lineTo(-22, -72); ctx.lineTo(-11, -60); ctx.lineTo(0, -78);
    ctx.lineTo(11, -60); ctx.lineTo(22, -72); ctx.lineTo(22, -52);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-9, -36, 5, 0, Math.PI * 2); ctx.arc(9, -36, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a0b16';
    ctx.beginPath(); ctx.arc(-9, -36, 2.5, 0, Math.PI * 2); ctx.arc(9, -36, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(52, -34); ctx.stroke();
    flame(ctx, 52, -44, 1.1, COLORS.flame);
    ctx.strokeStyle = '#3d0a14'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-8, -16); ctx.quadraticCurveTo(0, -10, 8, -16); ctx.stroke();
  }
  ctx.restore();
  // Name, HP bar, burn + strength markers.
  text(ctx, enemy.def.name, x, slot.y - 132, 16, COLORS.bone, 'center', true);
  hpBar(ctx, x, slot.y + 78, 110, enemy.hp, enemy.maxHp, enemy.block);
  if (enemy.burn > 0) {
    flame(ctx, x - 66, slot.y + 85, 0.7, COLORS.burn);
    text(ctx, String(enemy.burn), x - 66, slot.y + 85, 12, COLORS.bone, 'center', true, 'system-ui, sans-serif');
  }
  if (enemy.strength > 0) {
    text(ctx, `+${enemy.strength} STR`, x + 66, slot.y + 85, 12, '#c9b3ff', 'center', true, 'system-ui, sans-serif');
  }
}

/** The mage, standing at the bottom centre of the combat field. */
function drawPlayer(ctx, combat, time) {
  const x = 640;
  const y = 440 + Math.sin(time * 1.2) * 3;
  const { player } = combat;
  ctx.fillStyle = COLORS.enemyShadow;
  ctx.beginPath();
  ctx.ellipse(x, 506, 46, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Robe.
  ctx.fillStyle = '#5b3a8c';
  ctx.beginPath();
  ctx.moveTo(x - 26, 506); ctx.lineTo(x - 16, 440); ctx.lineTo(x + 16, 440); ctx.lineTo(x + 26, 506);
  ctx.closePath(); ctx.fill();
  // Sash + hood.
  ctx.fillStyle = COLORS.ember;
  ctx.fillRect(x - 16, 468, 32, 6);
  ctx.fillStyle = '#7a4fb5';
  ctx.beginPath(); ctx.arc(x, 426, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f5e9d3';
  ctx.beginPath(); ctx.arc(x, 430, 9, 0, Math.PI * 2); ctx.fill();
  // Staff with a live ember.
  ctx.strokeStyle = '#8a6b4a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x + 30, 506); ctx.lineTo(x + 36, 410); ctx.stroke();
  flame(ctx, x + 36, 398, 1.2, COLORS.ember);
  // HP + block + burn.
  hpBar(ctx, x, 520, 150, player.hp, player.maxHp, player.block);
  if (player.burn > 0) {
    flame(ctx, x - 96, 527, 0.7, COLORS.burn);
    text(ctx, String(player.burn), x - 96, 527, 12, COLORS.bone, 'center', true, 'system-ui, sans-serif');
  }
}

/** One card face: cost orb, name, art band, type, rules text. */
export function cardRect(index, count, selected) {
  const total = count * CARD.w + (count - 1) * COMBAT.cardGap;
  const x = (VIEW.width - total) / 2 + index * (CARD.w + COMBAT.cardGap);
  const y = COMBAT.handY - (selected ? 18 : 0);
  return { x, y, w: CARD.w, h: CARD.h };
}

export function drawCard(ctx, cardId, x, y, w, h, opts = {}) {
  const card = getCard(cardId);
  const hovered = !!opts.hovered;
  const selected = !!opts.selected;
  const playable = opts.playable !== false;
  const scale = w / CARD.w;
  const bg = card.type === 'attack' ? COLORS.cardAttack : card.type === 'skill' ? COLORS.cardSkill : COLORS.cardPower;
  ctx.save();
  if (hovered || selected) {
    ctx.shadowColor = 'rgba(255,179,71,0.7)';
    ctx.shadowBlur = 18;
  }
  ctx.fillStyle = playable ? bg : '#3a2a30';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = selected ? COLORS.emberBright : COLORS.cardEdge;
  ctx.lineWidth = selected ? 3 : 1.5;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  // Cost orb.
  ctx.fillStyle = COLORS.energy;
  ctx.beginPath();
  ctx.arc(x + 22 * scale, y + 22 * scale, 17 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0b2a33';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, String(card.cost), x + 22 * scale, y + 23 * scale, 20 * scale, '#08222b', 'center', true, 'system-ui, sans-serif');
  // Name.
  text(ctx, card.name, x + w / 2, y + 26 * scale, 15 * scale, COLORS.bone, 'center', true);
  // Art band with a drawn glyph.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(x + 8, y + 44 * scale, w - 16, 56 * scale);
  if (card.type === 'attack') flame(ctx, x + w / 2, y + 72 * scale, 1.6 * scale, COLORS.emberBright);
  else if (card.type === 'skill') shieldGlyph(ctx, x + w / 2, y + 72 * scale, 1.6, '#9fd0ff');
  else starGlyph(ctx, x + w / 2, y + 72 * scale, 1.3, '#e3ccff');
  // Type label.
  text(ctx, typeLabel(card.type), x + w / 2, y + 116 * scale, 11 * scale, COLORS.gold, 'center', true, 'system-ui, sans-serif');
  // Rules text.
  wrapText(ctx, card.text, x + w / 2, y + 152 * scale, w - 20, 13.5 * scale, COLORS.bone, 17 * scale);
  if (!playable) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
  }
}

/** Floating damage numbers, rising and fading. */
function drawFloaters(ctx, combat) {
  for (const f of combat.floaters) {
    const rise = (1 - f.life) * 46;
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.4));
    text(ctx, f.text, f.x, f.y - rise, 22, f.color, 'center', true, 'system-ui, sans-serif');
  }
  ctx.globalAlpha = 1;
}

/** A small pile of cards with a count, bottom corners of combat. */
function drawPile(ctx, x, y, count, label, hitId, areas) {
  ctx.fillStyle = '#2b1220';
  roundRect(ctx, x, y, 88, 88, 8);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#3d1a28';
  roundRect(ctx, x + 5, y + 5, 78, 78, 6);
  ctx.fill();
  text(ctx, String(count), x + 44, y + 34, 26, COLORS.bone, 'center', true, 'system-ui, sans-serif');
  text(ctx, label, x + 44, y + 66, 12, COLORS.muted, 'center', true, 'system-ui, sans-serif');
  addHitArea(areas, x, y, 88, 88, hitId);
}

/** The whole game, one frame. `view` carries screen, run, combat and UI state. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function draw(view, time) {
    const { screen, run, combat, reward, treasure, hover, selectedCard } = view;
    const areas = view.hitAreas;
    areas.length = 0;
    ctx.save();
    if (combat && combat.shake > 0) {
      const s = combat.shake;
      ctx.translate((Math.random() * 2 - 1) * s, (Math.random() * 2 - 1) * s);
    }
    drawBackground(ctx, time);
    if (screen === SCREEN_TITLE) drawTitle(ctx, run, areas);
    else if (screen === SCREEN_MAP) drawMap(ctx, run, areas);
    else if (screen === SCREEN_COMBAT) drawCombat(ctx, view, time);
    else if (screen === SCREEN_REWARD) drawReward(ctx, view, areas);
    else if (screen === SCREEN_REST) drawRest(ctx, view, areas);
    else if (screen === SCREEN_TREASURE) drawTreasure(ctx, view, areas);
    else if (screen === SCREEN_VICTORY) drawEnd(ctx, run, true, areas);
    else if (screen === SCREEN_DEFEAT) drawEnd(ctx, run, false, areas);
    ctx.restore();
  }
  return { draw };
}

function drawTitle(ctx, run, areas) {
  flame(ctx, 640, 190, 4.2, COLORS.ember);
  text(ctx, 'EMBER ARCANA', 640, 300, 64, COLORS.emberBright, 'center', true);
  text(ctx, 'A roguelike deckbuilder — climb the Cinder Spire', 640, 348, 20, COLORS.muted);
  text(ctx, 'Build your deck. Read every intent. Burn the Cinder King.', 640, 382, 18, COLORS.bone);
  // How to play.
  const lines = [
    'CLICK a card, then CLICK an enemy to play it — or press 1-5.',
    'SPACE or E ends your turn. Enemies show their next move before they act.',
    'Burn stacks deal fire damage at the end of your turn. Pick your path on the map.',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 452 + i * 28, 16, COLORS.muted));
  // Big begin button.
  ctx.fillStyle = COLORS.ember;
  roundRect(ctx, 490, 560, 300, 64, 12);
  ctx.fill();
  text(ctx, 'BEGIN THE CLIMB', 640, 593, 24, '#1a0b16', 'center', true);
  addHitArea(areas, 490, 560, 300, 64, 'begin');
  text(ctx, 'or press Enter', 640, 650, 15, COLORS.muted);
  if (run.seed !== undefined) text(ctx, `seed ${run.seed}`, 640, 700, 13, COLORS.muted);
}

function drawMap(ctx, run, areas) {
  drawTopBar(ctx, run);
  text(ctx, 'THE CINDER SPIRE', 640, 84, 30, COLORS.emberBright, 'center', true);
  text(ctx, 'Choose your next room — the road ahead is yours', 640, 110, 16, COLORS.muted);
  const map = run.map;
  // Links first, under the nodes.
  for (const node of map.floors.flat()) {
    for (const nextId of node.next) {
      const target = map.floors.flat().find((n) => n.id === nextId);
      if (!target) continue;
      ctx.strokeStyle = node.visited ? COLORS.mapLineDone : COLORS.mapLine;
      ctx.lineWidth = node.visited ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(node.x, node.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
    }
  }
  // Nodes.
  for (const node of map.floors.flat()) {
    const colors = {
      combat: COLORS.ember, elite: COLORS.elite, rest: COLORS.rest,
      treasure: COLORS.treasure, boss: COLORS.boss,
    };
    const color = colors[node.type];
    const r = node.type === 'boss' ? 34 : MAP.nodeR;
    ctx.fillStyle = node.visited ? '#3d1a28' : '#241019';
    ctx.beginPath(); ctx.arc(node.x, node.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = node.available ? COLORS.emberBright : node.visited ? COLORS.mapLineDone : color;
    ctx.lineWidth = node.available ? 4 : 2;
    ctx.beginPath(); ctx.arc(node.x, node.y, r, 0, Math.PI * 2); ctx.stroke();
    const glyph = node.type === 'combat' ? '⚔' : node.type === 'elite' ? '☠' : node.type === 'rest' ? '▲' : node.type === 'treasure' ? '◆' : '♛';
    text(ctx, glyph, node.x, node.y + 1, node.type === 'boss' ? 26 : 20, node.visited ? COLORS.muted : color, 'center', true, 'system-ui, sans-serif');
    text(ctx, nodeLabel(node.type), node.x, node.y + r + 14, 12, node.available ? COLORS.bone : COLORS.muted, 'center', true);
    if (map.currentId === node.id) {
      text(ctx, 'YOU ARE HERE', node.x + r + 10, node.y, 12, COLORS.emberBright, 'left', true, 'system-ui, sans-serif');
    }
    if (node.available) addHitArea(areas, node.x - r, node.y - r, r * 2, r * 2, 'map-node', { id: node.id });
  }
  // Legend.
  const legend = '⚔ Fight    ☠ Elite (harder, richer)    ▲ Rest (heal)    ◆ Treasure (relic)    ♛ Boss — the Cinder King';
  text(ctx, legend, 640, 736, 15, COLORS.muted, 'center', false, 'system-ui, sans-serif');
  text(ctx, `Deck: ${run.deck.length} cards   ·   Relics: ${run.relics.length === 0 ? 'none yet' : run.relics.map((r) => r.name).join(', ')}`, 640, 766, 14, COLORS.gold);
}

function drawCombat(ctx, view, time) {
  const { run, combat, hover, selectedCard } = view;
  const areas = view.hitAreas;
  enemyCount = combat.enemies.length;
  drawTopBar(ctx, run);
  text(ctx, `Turn ${combat.turn}`, 30, 84, 16, COLORS.muted, 'left', true);
  text(ctx, 'YOU — THE EMBER MAGE', 640, 84, 15, COLORS.muted, 'center', true);
  if (combat.player.powers.size > 0) {
    text(ctx, `Powers: ${[...combat.player.powers].map((p) => (p === 'fan' ? 'Fan the Flames' : 'Inner Furnace')).join(' · ')}`, 1250, 84, 13, '#c9b3ff', 'right', true);
  }
  // Enemies with intents.
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    drawIntent(ctx, enemy);
    drawEnemy(ctx, enemy, time);
    const slot = enemySlot(enemy.slot, combat.enemies.length);
    addHitArea(areas, slot.x - 70, slot.y - 90, 140, 180, 'enemy', { index: enemy.slot });
  }
  drawPlayer(ctx, combat, time);
  drawFloaters(ctx, combat);
  // Energy orb.
  ctx.fillStyle = '#0b2a33';
  ctx.beginPath(); ctx.arc(90, 640, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.energy;
  ctx.beginPath(); ctx.arc(90, 640, 38, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#bff3ff'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, String(combat.player.energy), 90, 642, 34, '#08222b', 'center', true, 'system-ui, sans-serif');
  text(ctx, `ENERGY`, 90, 694, 12, COLORS.muted, 'center', true, 'system-ui, sans-serif');
  // Piles.
  drawPile(ctx, 40, 700, combat.drawPile.length, 'DECK', 'deck-pile', areas);
  drawPile(ctx, 1150, 600, combat.discardPile.length, 'DISCARD', 'discard-pile', areas);
  // End Turn button.
  const canEnd = combat.phase === 'player';
  ctx.fillStyle = canEnd ? COLORS.ember : '#3a2a30';
  roundRect(ctx, COMBAT.endTurnX, COMBAT.endTurnY, COMBAT.endTurnW, COMBAT.endTurnH, 10);
  ctx.fill();
  text(ctx, 'END TURN', COMBAT.endTurnX + COMBAT.endTurnW / 2, COMBAT.endTurnY + 27, 20, canEnd ? '#1a0b16' : COLORS.muted, 'center', true);
  addHitArea(areas, COMBAT.endTurnX, COMBAT.endTurnY, COMBAT.endTurnW, COMBAT.endTurnH, 'end-turn');
  text(ctx, 'Space / E', COMBAT.endTurnX + COMBAT.endTurnW / 2, COMBAT.endTurnY + COMBAT.endTurnH + 16, 12, COLORS.muted);
  // Hand.
  combat.hand.forEach((cardId, i) => {
    const rect = cardRect(i, combat.hand.length, selectedCard === i);
    const isHovered = hover.x >= rect.x && hover.x <= rect.x + rect.w && hover.y >= rect.y && hover.y <= rect.y + rect.h;
    drawCard(ctx, cardId, rect.x, rect.y, rect.w, rect.h, {
      hovered: isHovered, selected: selectedCard === i, playable: canPlayCard(combat, i),
    });
    addHitArea(areas, rect.x, rect.y, rect.w, rect.h, 'card', { index: i });
  });
  if (selectedCard >= 0 && combat.hand[selectedCard]) {
    text(ctx, 'Now click an enemy — or press the number again to play on the first enemy', 640, 548, 14, COLORS.emberBright, 'center', true);
  }
  // Combat log, last three lines.
  const lines = combat.log.slice(-3);
  lines.forEach((line, i) => text(ctx, line, 30, 96 + i * 20, 13, 'rgba(201,169,180,0.9)', 'left', false, 'system-ui, sans-serif'));
}

function canPlayCard(combat, i) {
  if (combat.phase !== 'player') return false;
  const id = combat.hand[i];
  return !!id && getCard(id).cost <= combat.player.energy;
}

function drawReward(ctx, view, areas) {
  const { run, reward } = view;
  drawTopBar(ctx, run);
  text(ctx, 'VICTORY', 640, 110, 40, COLORS.victory, 'center', true);
  text(ctx, `+${reward.gold} gold — choose one card to add to your deck`, 640, 152, 18, COLORS.gold);
  const total = 3 * CARD.w + 2 * 30;
  reward.cards.forEach((cardId, i) => {
    const x = (VIEW.width - total) / 2 + i * (CARD.w + 30);
    const y = 220;
    drawCard(ctx, cardId, x, y, CARD.w, CARD.h, { playable: true });
    addHitArea(areas, x, y, CARD.w, CARD.h, 'reward-card', { index: i });
  });
  ctx.fillStyle = '#3d1a28';
  roundRect(ctx, 540, 480, 200, 52, 10);
  ctx.fill();
  text(ctx, 'Skip — keep deck', 640, 507, 17, COLORS.muted, 'center', true);
  addHitArea(areas, 540, 480, 200, 52, 'reward-skip');
  text(ctx, `Your deck: ${run.deck.length} cards`, 640, 580, 15, COLORS.muted);
}

function drawRest(ctx, view, areas) {
  const { run } = view;
  drawTopBar(ctx, run);
  flame(ctx, 640, 170, 2.6, COLORS.ember);
  text(ctx, 'THE EMBER HEARTH', 640, 260, 36, COLORS.emberBright, 'center', true);
  text(ctx, 'A quiet fire in the dark. Rest a while — choose one.', 640, 300, 18, COLORS.muted);
  const options = [
    { id: 'heal', title: 'Rest by the fire', text: `Heal ${run.restHeal} HP`, sub: `(${run.hp} → ${Math.min(run.maxHp, run.hp + run.restHeal)})` },
    { id: 'vigor', title: 'Bank the heat', text: '+6 max HP', sub: '(a sturdier mage for the climb)' },
  ];
  options.forEach((opt, i) => {
    const x = 340 + i * 320;
    const y = 360;
    ctx.fillStyle = '#241019';
    roundRect(ctx, x, y, 280, 170, 12);
    ctx.fill();
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, opt.title, x + 140, y + 40, 20, COLORS.bone, 'center', true);
    text(ctx, opt.text, x + 140, y + 84, 22, COLORS.rest, 'center', true);
    text(ctx, opt.sub, x + 140, y + 120, 14, COLORS.muted);
    addHitArea(areas, x, y, 280, 170, 'rest-option', { id: opt.id });
  });
  text(ctx, 'Click one — or press 1 / 2', 640, 590, 15, COLORS.muted);
}

function drawTreasure(ctx, view, areas) {
  const { run, treasure } = view;
  drawTopBar(ctx, run);
  text(ctx, '◆  TREASURE  ◆', 640, 130, 36, COLORS.treasure, 'center', true);
  text(ctx, 'A cache left by a climber who never came back. Take one relic.', 640, 172, 18, COLORS.muted);
  treasure.forEach((relic, i) => {
    const x = 380 + i * 300;
    const y = 240;
    ctx.fillStyle = '#241019';
    roundRect(ctx, x, y, 260, 220, 12);
    ctx.fill();
    ctx.strokeStyle = COLORS.treasure;
    ctx.lineWidth = 2;
    ctx.stroke();
    starGlyph(ctx, x + 130, y + 60, 1.6, COLORS.treasure);
    text(ctx, relic.name, x + 130, y + 120, 20, COLORS.bone, 'center', true);
    wrapText(ctx, relic.text, x + 130, y + 168, 220, 15, COLORS.muted, 20);
    addHitArea(areas, x, y, 260, 220, 'treasure-relic', { index: i });
  });
  text(ctx, 'Click one relic to take it', 640, 520, 15, COLORS.muted);
}

function drawEnd(ctx, run, victory, areas) {
  const title = victory ? 'THE SPIRE IS YOURS' : 'THE EMBERS FADE';
  const color = victory ? COLORS.victory : COLORS.hp;
  if (victory) flame(ctx, 640, 170, 3.4, COLORS.ember);
  text(ctx, title, 640, victory ? 280 : 260, 52, color, 'center', true);
  text(ctx, victory ? 'The Cinder King is ash. The mage walks down in daylight.' : 'The Spire keeps its fire — this time. The deck remembers.', 640, victory ? 330 : 310, 19, COLORS.bone);
  const stats = [
    `Floors climbed: ${run.floor} / 8`,
    `Damage dealt: ${run.stats.damageDealt}`,
    `Cards played: ${run.stats.cardsPlayed}`,
    `Gold gathered: ${run.gold}`,
    `Deck: ${run.deck.length} cards`,
  ];
  if (victory) stats.unshift('VICTORY — the run is complete');
  stats.forEach((line, i) => text(ctx, line, 640, 400 + i * 30, 18, COLORS.muted));
  ctx.fillStyle = COLORS.ember;
  roundRect(ctx, 490, 600, 300, 64, 12);
  ctx.fill();
  text(ctx, 'CLIMB AGAIN', 640, 633, 24, '#1a0b16', 'center', true);
  addHitArea(areas, 490, 600, 300, 64, 'again');
  text(ctx, 'or press R', 640, 690, 15, COLORS.muted);
}
