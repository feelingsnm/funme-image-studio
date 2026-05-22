# Funme Image Studio · Design System

**版本:** v1.0 · 2026-05-22
**风格定位:** Dark Gold Liquid Glass · 暗金液态玻璃
**适用范围:** Funme Image Studio v2 前端,以及后续衍生项目

---

## 0 · 设计哲学

> 暗背景上漂浮的金色玻璃片,内容像隔着夕阳琥珀看世界。

三条不可违背的原则:

1. **金不喧宾夺主** — 金是品牌色,但永远是 hover / selected / accent 用,大面积要靠暗咖底色压住
2. **玻璃要"真透" not "假糊"** — `.glass` 必须有 backdrop-filter,无 blur 就降级成实色 card,不能假装玻璃
3. **选中态视觉重于一切** — 任何 picker / chip / card 的选中态必须**一眼可见**,靠金色渐变填充 + 描边 + inset 高光三重叠加

---

## 1 · 色彩 Tokens

### 1.1 CSS Variables(HSL,只写 `H S% L%`)

```css
:root {
  --bg:       32 16% 4%;   /* 深咖近黑,页面底色 */
  --surface:  34 14% 8%;   /* 表面层 */
  --card:     36 14% 11%;  /* 实体卡(无玻璃时) */
  --border:   40 24% 22%;  /* 暗金描边 */
  --fg:       38 30% 92%;  /* 暖白文字 */
  --muted:    38 12% 60%;  /* 暗金灰,副文 */
  --brand:    38 65% 55%;  /* 主品牌色 · 暗金 */
  --brand-fg: 30 15% 6%;   /* 印在金面上的字色 */
  --danger:   0 65% 58%;
  --success:  142 55% 50%;
  --gold-glow: 40 80% 60%; /* 金辐射用 */
}
```

用 `hsl(var(--xxx))` 或 `hsl(var(--xxx) / 0.5)` 调用。

### 1.2 Gold 色阶(Tailwind `gold-*`)

| Token | HSL | 用途 |
|---|---|---|
| `gold-50`  | `42 90% 90%` | 文字高亮极限,几乎是亮金白 |
| `gold-100` | `42 80% 78%` | 选中态主文本色 |
| `gold-200` | `40 75% 70%` | 标题强调 / Badge 文字 |
| `gold-300` | `40 70% 60%` | 选中描边 / 高光底 |
| `gold-400` | `40 65% 52%` | 按钮顶部 / Switch ON |
| `gold-500` | `38 60% 44%` | 按钮主色 / 选中渐变中点 |
| `gold-600` | `36 55% 36%` | 按钮底部 / 描边 |
| `gold-700` | `34 50% 28%` | 暗描边 / 选中渐变底 |
| `gold-800` | `32 45% 20%` | 弱描边 / 背景 |
| `gold-900` | `30 40% 12%` | 极暗,几乎是底色 |

**用色规则:**
- 文字:`gold-100` ~ `gold-200`
- 选中态填充:`from-gold-500/40 to-gold-700/45`
- 选中态描边:`gold-300/50` ~ `gold-400/60`
- 默认描边:`gold-700/30`
- hover 描边:`gold-400/45`

### 1.3 危险态 / 成功态

仅在错误提示 / 收藏 / 状态徽章用,**永远不要**作为常规交互色:

- `danger` — 错误 / 禁止变形 / 不可恢复操作
- `success` — "已生成" badge / 收藏 ⭐ 激活

---

## 2 · Typography

### 2.1 字体栈

```css
--font-sans: "Inter", system-ui, -apple-system, "Segoe UI", "PingFang SC",
  "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
--font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
```

代码 / 数字 / token 用 mono;其它一律 sans。

### 2.2 字号节奏

| Class | Size | 用途 |
|---|---|---|
| `text-display` | 60px / line 1.05 / tracking -0.02em | 首页 hero 大标题(目前未用) |
| `text-2xl` | 24px | 页面 H1("历史 & 收藏") |
| `text-base` | 16px | 标题 H2 / 主按钮 |
| `text-sm` | 14px | 正文 / chip / button |
| `text-xs` | 12px | 副文 / hint / metadata |
| `text-[11px]` / `text-[10px]` | 极小 | 步骤编号 / mono 标签 / Badge |

### 2.3 字间距 letter-spacing

- 大标题:`tracking-tight`(-0.025em),收紧
- 副标 / 装饰文字:`tracking-wide` 或 `tracking-[0.2em]` ~ `tracking-[0.25em]`,展开金属感
- 普通文本:不设

### 2.4 文字特效

```css
/* 主品牌色金光描边,用于 hero 关键词 */
.text-gold-glow {
  color: hsl(40, 75%, 70%);
  text-shadow: 0 0 14px hsla(40, 80%, 50%, 0.4);
}
```

用法:`<span class="text-gold-glow">上传参考图</span>`

---

## 3 · 背景层(Background Stack)

页面背景是 3 层叠加,**不要省略任何一层**:

```
┌─────────────────────────────────┐
│  html  · 深咖底色 (hsl(--bg))    │ ← 防白屏闪烁
│                                  │
│  ┌──────────────────────────┐   │
│  │ body::before (z: -2)     │   │ ← 主视觉图 + Ken Burns
│  │ url(/bg-seasons.webp)    │   │
│  │ opacity: 0.85            │   │
│  │ animation: 60s 缓动呼吸   │   │
│  └──────────────────────────┘   │
│  ┌──────────────────────────┐   │
│  │ body::after (z: -1)      │   │ ← 暗金 vignette overlay
│  │ • 顶部 12% 渐变压暗      │   │   (保护 nav)
│  │ • 中间 56% 完全露图      │   │
│  │ • 底部 8% 渐变压暗       │   │   (保护 footer)
│  │ • 四角 radial vignette   │   │   (电影感)
│  └──────────────────────────┘   │
│                                  │
│  你的 UI(默认 z >= 0)          │ ← glass 面板浮在上面
└─────────────────────────────────┘
```

**核心约束:**
- 主图必须 **WebP**(≤300KB,JPEG 备用),`<400KB` 是硬上限
- `background-attachment: fixed` 滚动时不重绘
- `body { background-color: transparent }` ← **关键**,不然伪元素被遮
- 主图换其它主题时,改 url + 调 opacity 即可,不动 vignette

### 3.1 Ken Burns 呼吸动画

```css
@keyframes ken-burns {
  0%   { transform: scale(1.05) translate(-1.5%, -1%); }
  50%  { transform: scale(1.12) translate(1.5%, 0.8%); }
  100% { transform: scale(1.05) translate(-1%, 1.5%); }
}
```

- 周期 **60s**,`ease-in-out infinite alternate`
- scale 从 1.05 → 1.12,**不要超 1.2**(会显得晃)
- translate 在 ±2% 内,**不要超 5%**(否则图边露白)
- `will-change: transform` 提示浏览器优化

---

## 4 · 液态玻璃质感(Liquid Glass)

4 个 utility class,**永远不要在组件里手写玻璃样式**,引用这些就行。

### 4.1 `.glass` · 标准玻璃面板

```css
background: linear-gradient(180deg,
  hsla(40, 30%, 18%, 0.55) 0%,
  hsla(30, 20%, 10%, 0.65) 100%);
backdrop-filter: blur(20px) saturate(160%);
border: 1px solid hsla(40, 50%, 70%, 0.08);
box-shadow:
  inset 0 1px 0 hsla(40, 80%, 80%, 0.08),  /* 顶部高光 */
  inset 0 0 0 1px hsla(40, 60%, 60%, 0.02),
  0 12px 32px -8px rgba(0, 0, 0, 0.5),     /* 主投影 */
  0 2px 6px rgba(0, 0, 0, 0.3);            /* 近地投影 */
```

**用途:** 大卡片 / Section / 结果面板 / 上传区
**配 `rounded-2xl`**

### 4.2 `.glass-strong` · 厚重玻璃

```css
background: linear-gradient(180deg,
  hsla(36, 22%, 14%, 0.78) 0%,
  hsla(28, 18%, 8%, 0.82) 100%);
backdrop-filter: blur(28px) saturate(180%);
border: 1px solid hsla(40, 55%, 65%, 0.12);
box-shadow:
  inset 0 1px 0 hsla(40, 80%, 80%, 0.10),
  0 16px 48px -10px rgba(0, 0, 0, 0.6);
```

**用途:** 顶部 nav / Inspector 浮窗 / Modal
**比 `.glass` 不透明度更高,模糊更强,保证 sticky 容器上的内容绝对清晰**

### 4.3 `.glass-inset` · 内嵌玻璃

```css
background: hsla(40, 18%, 14%, 0.45);
border: 1px solid hsla(40, 40%, 50%, 0.08);
box-shadow: inset 0 1px 0 hsla(40, 60%, 70%, 0.04);
```

**用途:** Input / Textarea / Select / 内层容器(`.glass` 里再套一层)/ ChipPicker 外壳
**无 backdrop-filter** — 因为已经在 `.glass` 里面,套两层 blur 会糊

### 4.4 `.glass-selected` · 金光选中态

```css
background: linear-gradient(180deg,
  hsla(40, 55%, 28%, 0.55) 0%,
  hsla(34, 40%, 16%, 0.65) 100%);
border-color: hsla(40, 75%, 60%, 0.55);
box-shadow:
  inset 0 1px 0 hsla(40, 90%, 80%, 0.18),
  0 0 0 1px hsla(40, 70%, 55%, 0.3),
  0 8px 24px -6px hsla(40, 70%, 30%, 0.4),
  0 0 20px -4px hsla(40, 80%, 50%, 0.3);
```

**用途:** PresetCard 选中 / nav 当前 tab / hover-card / 任意"激活态"
**永远跟 `scale-[1.02]` 配合**,scale 是反馈,glass 是视觉

---

## 5 · 按钮(Button)

### 5.1 `.btn-gold` · 主按钮(出图、确认、提交)

```css
background: linear-gradient(180deg, hsl(42 70% 58%), hsl(36 60% 42%));
color: hsl(var(--brand-fg));
border: 1px solid hsla(40, 80%, 70%, 0.5);
box-shadow:
  inset 0 1px 0 hsla(40, 100%, 90%, 0.4),   /* 顶部白光 */
  inset 0 -1px 0 hsla(30, 50%, 20%, 0.5),   /* 底部暗影,营造金属厚度 */
  0 6px 20px -4px hsla(40, 70%, 40%, 0.5),  /* 外部金光 */
  0 0 12px -2px hsla(40, 80%, 50%, 0.35);   /* 弥散光 */
```

`:hover` 时整体亮一档 + 阴影更猛;`:disabled` 退化到暗灰。

### 5.2 Button Variants(`<Button variant="...">`)

| variant | 视觉 | 用途 |
|---|---|---|
| **primary**(默认) | `btn-gold` | 唯一的"生成" / 主提交按钮(**每页 1 个**) |
| **secondary** | `glass-inset` | 中性次级操作 |
| **ghost** | 透明 + hover-white/5 | 顶导 tab / icon 按钮 / 返回链接 |
| **outline** | 描边 + 透明 | 替代 secondary 的更轻方案 |
| **danger** | 红底白字 | 删除 / 重置 |

**Size:** `sm`(h-8 px-3) / `md`(h-10 px-4,默认) / `lg`(h-12 px-6) / `icon`(h-9 w-9 方形)

---

## 6 · 选项框规范 ⭐ 重点

**所有同类选项框必须视觉统一**,这是项目目前最痛的迭代教训。

### 6.1 统一三件套:容器 + chip + 选中态

```jsx
<div className="inline-flex flex-wrap rounded-xl glass-inset p-1 gap-1 max-w-full">
  {options.map((o) => (
    <button
      className={cn(
        "h-9 rounded-lg px-4 text-sm font-medium transition-all active:scale-95 border",
        selected
          ? "text-gold-50 bg-gradient-to-b from-gold-500/40 to-gold-700/45 border-gold-300/50 shadow-[inset_0_1px_0_hsla(40,100%,85%,0.2),0_3px_12px_-3px_hsla(40,80%,50%,0.45)]"
          : "text-muted hover:text-gold-100 hover:bg-white/5 border-transparent"
      )}
    >
      {o.label}
    </button>
  ))}
</div>
```

**关键参数:**
- 容器: `rounded-xl glass-inset p-1 gap-1`
- chip 高: `h-9`(36px),`px-4`,`rounded-lg`
- 选中态:**3 层叠加** — 渐变填充 + 金描边 + inset 顶部高光
- **不要浮动 ✓ 徽章** —— 选中态本身已经足够明显
- 未选中:透明背景,文字 muted,hover 时浅金 + 浅白底

### 6.2 自定义 chip(末尾的"✎ 自定义")

```jsx
<button
  className="h-9 rounded-lg px-4 text-sm font-medium border-dashed border
             inline-flex items-center gap-1.5
             text-muted border-gold-700/50
             hover:border-gold-400/60 hover:text-gold-200"
>
  <Pencil className="h-3 w-3" />
  自定义
</button>
```

- 虚线边框(`border-dashed`)是自定义的视觉信号
- 选中态用同款金色填充 + 虚线保留
- 点击展开下方 `Input` 或 `Textarea`(同容器内,不要 modal)

### 6.3 多选 chip(`scene.scenery`)

- 视觉**完全一样**
- 选中 chip 多个时,所有选中态 chip 都用 `.glass-selected` 样式
- 第一个 chip 是"不指定"(清空选择),用同款样式

### 6.4 反模式 ❌

| 不要做 | 原因 |
|---|---|
| 圆角 `rounded-full` chip | 视觉零散,跟 Segmented 不统一 |
| 浮动 `absolute -top-1.5 -right-1.5` ✓ 徽章 | 选中态填充已经够,徽章是冗余 |
| 不同模块用不同选项样式 | 用户认知负担,看起来"拼贴" |
| chip 不包外层 `glass-inset` 容器 | 失去"一组选项"的视觉感 |

---

## 7 · PresetCard · 大卡片选择器

仅用于**带视觉预览的少量选项**,如拍摄意图(4-5 张)、输出比例(5-6 张)。

```jsx
<PresetCard
  selected={...}
  onClick={...}
  label="电影感"
  description="氛围优先 · 更艺术化"
  visual={<Camera className="h-7 w-7 text-brand/70" />}
  pill="推荐"  // 可选,右上角小标
/>
```

**关键 class:**
- 容器: `glass rounded-xl p-3`
- 选中:`glass-selected scale-[1.02] ring-2 ring-brand/40`
- visual 区:`aspect-square rounded-lg glass-inset`,放图标 / 缩略图
- 自定义卡:虚线 `border-2 border-dashed`

**布局:** `grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3`,**5 张并排是上限**,超过用 ChipPicker

---

## 8 · 表单元素

### 8.1 Input / Textarea

```jsx
<Input className="h-10 rounded-lg glass-inset px-3 text-sm text-fg
                  placeholder:text-muted/70
                  focus-visible:ring-2 focus-visible:ring-brand/40
                  focus-visible:border-brand/60" />
```

- 默认 `glass-inset` 底
- `focus` 时金色 ring(40% 透明度,不刺眼)
- `aria-[invalid=true]:border-danger` 错误态自动红边
- Textarea:`min-h-[80px] resize-y`

### 8.2 Switch

```jsx
<Switch
  checked={...}
  onCheckedChange={...}
/>
```

- ON:`bg-gradient-to-b from-gold-400 to-gold-600` + 金光阴影
- OFF:`bg-gold-900/40 border-gold-700/40`
- 圆点白色,平移 22px

### 8.3 Slider

```jsx
<Slider value={50} onChange={...} min={0} max={100} />
```

- 轨道:`bg-gold-800/40`
- 滑块:`from-gold-300 to-gold-500` 金渐变 + 金光阴影

### 8.4 Select(原生)

`glass-inset` 底 + `ChevronDown` 装饰,**避免做下拉菜单** —— 选项 ≤8 用 ChipPicker / Segmented 更直观

---

## 9 · 卡片(Card)

```jsx
<Card>           {/* = glass rounded-2xl */}
  <CardHeader>   {/* px-5 pt-5 pb-3,边框分隔 */}
    <CardTitle>...</CardTitle>
    <CardDescription>...</CardDescription>
  </CardHeader>
  <CardContent>  {/* px-5 pb-5 */}
  </CardContent>
</Card>
```

### Section(9 模块统一外壳)

```jsx
<Section
  step="01"
  title="拍摄意图"
  description="决定整张图的气质..."
  hint="可选的灰色斜体提示"
  action={<Switch />} // 标题右侧操作区
>
  {children}
</Section>
```

- 玻璃面板 + 编号 + 标题
- step 用 `font-mono text-[11px] text-brand/80 tracking-widest`
- description 用 `text-sm text-muted`,hint 用 `text-xs italic`

---

## 10 · 圆角 / 阴影 / 间距

### 10.1 圆角

| Class | px | 用途 |
|---|---|---|
| `rounded-md` | 6 | icon button / 小标签 |
| `rounded-lg` | 8 | chip / input / 小按钮 |
| `rounded-xl` | 14 | 容器 / collapsible / chip 外壳 |
| `rounded-2xl` | 18 | 大卡片 / 主面板 |
| `rounded-full` | ∞ | Badge / 头像 / 圆形圆点 |

### 10.2 阴影

| Class | 用途 |
|---|---|
| `shadow-card` | 默认卡片投影 |
| `shadow-pop` | 浮窗(Inspector) |
| `shadow-gold-glow` | 主品牌色金光,用于 hover/active 反馈 |

### 10.3 间距 gap

- chip 之间:`gap-1` ~ `gap-2.5`
- Field row 之间:`space-y-4` ~ `space-y-5`
- Section 之间:`space-y-5` ~ `space-y-6`
- 网格 grid 内部:`gap-3` ~ `gap-4`

---

## 11 · 动效

### 11.1 微交互(默认必有)

| 元素 | 动效 |
|---|---|
| chip / button | `active:scale-95`,按下时缩小反馈 |
| PresetCard | `selected: scale-[1.02]` + hover `scale-[1.02]` |
| Switch / Chevron | `transition-transform` |
| Collapsible | chevron `rotate-180` + 内容 `border-t` 揭示 |

### 11.2 全局动画 keyframes

```css
@keyframes shimmer {
  0%, 100% { opacity: 1; }
  50%      { opacity: 0.6; }
}
@keyframes ken-burns { /* 见 §3.1 */ }
```

**用法:**
- `animate-shimmer` — Loading 占位卡片(2.5s 循环)
- `animate-[ken-burns_60s_ease-in-out_infinite_alternate]` — 仅背景

### 11.3 反模式

- **不要**用 `transition: all`,只 transition 你要的属性(避免意外)
- **不要**用 spring / bounce 等"卡通"动效
- **不要**做超过 0.3s 的非主背景动画
- **不要**给 chip 加 `transform: rotate` 等花活

---

## 12 · 光标(Cursor)

3 个状态,统一暗金极简箭头风格:

```css
:root {
  --cursor-default: url(暗金箭头 24x24) 4 3, auto;
  --cursor-pointer: url(同箭头 + 金光辐射 28x28) 4 3, pointer;
  --cursor-text:    url(金色 I-beam 20x28) 10 14, text;
}
```

应用规则:
- `html, body` → default
- `a / button / [role=button] / [role=radio] / [role=switch] / label / select` → pointer
- `input / textarea` → text
- `:disabled / [aria-disabled=true]` → `not-allowed`(系统默认)

**不要**用萌系 / 卡通 / 动物光标 — 跟整体气质不符。

---

## 13 · 图标(lucide-react)

### 13.1 尺寸

| Class | px | 用途 |
|---|---|---|
| `h-3 w-3` | 12 | chip 内嵌图标 |
| `h-3.5 w-3.5` | 14 | 小按钮 / hint |
| `h-4 w-4` | 16 | 默认 button 内 |
| `h-5 w-5` | 20 | 大按钮 / nav |
| `h-7 w-7` | 28 | PresetCard 视觉占位 |
| `h-10 w-10` | 40 | 空态主图标 |

### 13.2 颜色

- 主要 icon:`text-brand` 或 `text-brand/70`
- 灰色 icon:`text-muted`
- 选中态 icon:`text-gold-100`
- 危险 icon:`text-danger`

### 13.3 常用图标

| 用途 | 图标 |
|---|---|
| 生成 / 自定义 | `Sparkles` |
| 上传 | `Upload` |
| 加载 | `Loader2 className="animate-spin"` |
| 关闭 | `X` |
| 确认 | `Check` |
| 编辑 | `Pencil` |
| 添加 | `Plus` |
| 收藏 | `Star`(`fill-current` 表示已收藏) |
| 重置 | `RotateCw` |
| 下载 | `Download` |
| 历史 | `Clock` / `History` |
| 锁定 | `Lock` |
| 警告 | `AlertCircle` |

---

## 14 · 反模式总结(Don'ts)

| 不要 | 原因 |
|---|---|
| 直接用 `bg-card` / `bg-surface` 实色当面板背景 | 失去玻璃感,破坏统一风格 |
| Modal / Drawer 用 backdrop-blur 蒙层 | 用 `glass-strong` 浮窗代替,移动端不易眩晕 |
| 不同 picker 用不同视觉(段控 / 圆 chip / 大卡混搭) | 看起来"拼贴",用户认知负担 |
| 文字直接放在主背景图上 | 必须套 glass / glass-inset / overlay,否则花背景上读不清 |
| 给大段文字加 `text-gold-glow` | 仅用于 hero 1-3 个关键词,大面积会刺眼 |
| 用 emoji 当 UI 图标 | 用 lucide-react SVG,emoji 只用在节日 chip(`🎄🧧`) |
| 大量使用 `!important` | globals.css 之外几乎不该出现 |
| 写死像素值(`width: 380px`) | 用 Tailwind 间距体系或 `max-w-[...]` |

---

## 15 · 从 0 写一个新 Section · 实例

完整模板,**复制粘贴改字段名即可**:

```tsx
"use client";
import { Section } from "@/components/ui/section";
import { ChipPicker } from "@/components/ui/chip-picker";
import { Input } from "@/components/ui/input";
import { useGenerateStore } from "@/lib/store";

const MY_PRESETS = [
  { id: "a", labelZh: "选项A", phraseEn: "option A english phrase" },
  { id: "b", labelZh: "选项B", phraseEn: "option B english phrase" },
];

export function MyNewSection() {
  const value = useGenerateStore((s) => s.selection.myField);
  const patch = useGenerateStore((s) => s.patchSelection);

  return (
    <Section
      step="10"
      title="新模块"
      description="一句话说明这个模块是做什么的"
    >
      <div className="space-y-5">
        <Field label="主选项">
          <ChipPicker
            value={value}
            onChange={(v) => patch("myField", v)}
            options={MY_PRESETS}
            customPlaceholder="如 自定义示例 / 另一个示例"
          />
        </Field>

        <Field label="补充说明(可选)">
          <Input
            value={...}
            onChange={...}
            placeholder="..."
          />
        </Field>
      </div>
    </Section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[100px_1fr] items-start gap-3">
      <span className="text-sm text-muted pt-1.5">{label}</span>
      <div>{children}</div>
    </div>
  );
}
```

---

## 16 · 文件分布速查

```
frontend/
├── app/
│   ├── globals.css       ← 所有 token / glass / cursor / keyframes
│   ├── layout.tsx        ← html 套 bg-bg, body 透明
│   └── page.tsx          ← max-w-[1600px], grid-cols-[1fr_640px]
├── tailwind.config.ts    ← gold-50 ~ 900 色阶, shadow, animation
├── public/
│   └── bg-seasons.webp   ← 主背景图(替换时保持 ≤ 300KB)
└── components/
    ├── ui/               ← 所有原子组件(必须复用,不要再造轮子)
    │   ├── button.tsx
    │   ├── chip-picker.tsx  ← 统一选项框
    │   ├── preset-card.tsx  ← 大卡片
    │   ├── section.tsx      ← 9 模块外壳
    │   ├── segmented.tsx    ← 段控(2-3 项专用)
    │   ├── switch.tsx
    │   ├── slider.tsx
    │   ├── card.tsx
    │   ├── input.tsx
    │   ├── textarea.tsx
    │   ├── select.tsx
    │   ├── collapsible.tsx
    │   └── badge.tsx
    ├── modules/          ← 9 个业务 section
    ├── shell/            ← TopNav
    ├── result/           ← 结果网格 + 生成按钮
    ├── inspector/        ← Prompt Inspector 浮窗
    └── reference/        ← 参考图上传 + 锁定卡(reference-upload.tsx / reference-lock-card.tsx)
```

---

## 附录 A · 性能 / 文件大小

- 主背景图 **WebP quality 78**,目标 ≤ 300KB
- SVG cursor 用 inline `data:image/svg+xml;utf8,...`,避免外部请求
- 玻璃面板的 `backdrop-filter` 在低端机有性能开销 → 移动端可考虑降级到实色 `bg-card`(用 `@media (max-width: 640px)` 重定义 `.glass`)
- Ken Burns 动画 60s 循环,**不要**调短到 < 30s 会让用户眼花

## 附录 B · 可访问性

- 所有 `<button>` 必须有 `aria-label` 或可见文字
- chip 容器加 `role="radiogroup"`,chip 加 `role="radio" aria-checked`
- Switch 加 `role="switch" aria-checked`
- 错误态 Input 加 `aria-invalid="true"`,样式会自动红边
- 焦点态必须可见(`focus-visible:ring-2 ring-brand/40`)
- 颜色对比度:`gold-100 / 200` on `bg` 已经测过 ≥ 4.5,符合 WCAG AA

---

**文档版本:** v1.0
**最后更新:** 2026-05-22
**维护者:** 跟着代码走,任何视觉决策跟这份文档冲突时**改文档,不要改代码偏离**
