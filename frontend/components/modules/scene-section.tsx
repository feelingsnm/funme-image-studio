"use client";
import { Section } from "@/components/ui/section";
import { Segmented } from "@/components/ui/segmented";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  SCENE_SETTING_PRESETS,
  SEASON_PRESETS,
  SCENERY_TAG_PRESETS,
  FESTIVAL_PRESETS,
} from "@/lib/presets";
import { useGenerateStore } from "@/lib/store";
import type { Festival, Season, SceneryTag } from "@/lib/types";

/** [5] 环境氛围 · 季节 / 场景 / 节日 三段拆分 */
export function SceneSection() {
  const scene = useGenerateStore((s) => s.selection.scene);
  const patchNested = useGenerateStore((s) => s.patchNested);

  const visibleScenery = SCENERY_TAG_PRESETS.filter(
    (t) => !t.setting || t.setting === scene.setting
  );

  function toggleScenery(id: SceneryTag) {
    const has = scene.scenery.includes(id);
    patchNested(
      "scene",
      "scenery",
      has ? scene.scenery.filter((t) => t !== id) : [...scene.scenery, id]
    );
  }

  function pickSeason(s: Season | "none") {
    patchNested("scene", "season", s === "none" ? undefined : s);
  }
  function pickFestival(f: Festival | "none") {
    patchNested("scene", "festival", f === "none" ? undefined : f);
  }

  return (
    <Section
      step="05"
      title="环境氛围"
      description="先选室内 / 户外,然后选季节 / 场景 / 节日(均可空)"
    >
      <div className="space-y-5">
        {/* 室内 / 户外 */}
        <div>
          <div className="text-xs text-muted mb-2 tracking-wide">场地类型</div>
          <Segmented
            value={scene.setting}
            onChange={(v) => patchNested("scene", "setting", v)}
            options={SCENE_SETTING_PRESETS.map((p) => ({
              value: p.id,
              label: p.labelZh,
            }))}
          />
        </div>

        {/* 季节 */}
        <div>
          <div className="text-xs text-muted mb-2 tracking-wide">季节 · 单选</div>
          <div className="inline-flex flex-wrap rounded-xl glass-inset p-1 gap-1 max-w-full">
            <SeasonChip
              label="不指定"
              selected={!scene.season}
              onClick={() => pickSeason("none")}
            />
            {SEASON_PRESETS.map((p) => (
              <SeasonChip
                key={p.id}
                label={p.labelZh}
                selected={p.id === scene.season}
                onClick={() => pickSeason(p.id)}
              />
            ))}
          </div>
        </div>

        {/* 场景地点 */}
        <div>
          <div className="text-xs text-muted mb-2 tracking-wide">
            场景地点 · 可多选 · 留空走自定义补充
          </div>
          <div className="inline-flex flex-wrap rounded-xl glass-inset p-1 gap-1 max-w-full">
            {/* 不指定:清空所有 scenery */}
            <button
              type="button"
              onClick={() => patchNested("scene", "scenery", [])}
              className={cn(
                "h-9 rounded-lg px-4 text-sm font-medium transition-all active:scale-95 border",
                scene.scenery.length === 0
                  ? "text-gold-50 bg-gradient-to-b from-gold-500/40 to-gold-700/45 border-gold-300/50 shadow-[inset_0_1px_0_hsla(40,100%,85%,0.2),0_3px_12px_-3px_hsla(40,80%,50%,0.45)]"
                  : "text-muted hover:text-gold-100 hover:bg-white/5 border-transparent"
              )}
            >
              不指定
            </button>

            {visibleScenery.map((tag) => {
              const selected = scene.scenery.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => toggleScenery(tag.id)}
                  className={cn(
                    "h-9 rounded-lg px-4 text-sm font-medium transition-all active:scale-95 border",
                    selected
                      ? "text-gold-50 bg-gradient-to-b from-gold-500/40 to-gold-700/45 border-gold-300/50 shadow-[inset_0_1px_0_hsla(40,100%,85%,0.2),0_3px_12px_-3px_hsla(40,80%,50%,0.45)]"
                      : "text-muted hover:text-gold-100 hover:bg-white/5 border-transparent"
                  )}
                >
                  {tag.labelZh}
                </button>
              );
            })}
          </div>
        </div>

        {/* 节日 */}
        <div>
          <div className="text-xs text-muted mb-2 tracking-wide">节日 · 单选</div>
          <div className="inline-flex flex-wrap rounded-xl glass-inset p-1 gap-1 max-w-full">
            <FestivalChip
              label="不指定"
              selected={!scene.festival}
              onClick={() => pickFestival("none")}
            />
            {FESTIVAL_PRESETS.map((p) => (
              <FestivalChip
                key={p.id}
                emoji={p.emoji}
                label={p.labelZh}
                selected={p.id === scene.festival}
                onClick={() => pickFestival(p.id)}
              />
            ))}
          </div>
        </div>

        {/* 自定义补充 */}
        <div>
          <div className="text-xs text-muted mb-1.5 tracking-wide">自定义场景补充(可选)</div>
          <Textarea
            value={scene.customText ?? ""}
            onChange={(e) =>
              patchNested("scene", "customText", e.target.value || undefined)
            }
            placeholder="如:窗外有雨 / 黄昏的海岸 / 霓虹倒影"
            rows={2}
          />
          <p className="mt-1.5 text-xs text-muted/70 italic">
            提示:用具体物件和氛围,而不是参数化描述
          </p>
        </div>
      </div>
    </Section>
  );
}

// ============================================================
// chip 组件
// ============================================================

function SeasonChip({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "h-9 rounded-lg px-4 text-sm font-medium transition-all active:scale-95 border",
        selected
          ? "text-gold-50 bg-gradient-to-b from-gold-500/40 to-gold-700/45 border-gold-300/50 shadow-[inset_0_1px_0_hsla(40,100%,85%,0.2),0_3px_12px_-3px_hsla(40,80%,50%,0.45)]"
          : "text-muted hover:text-gold-100 hover:bg-white/5 border-transparent"
      )}
    >
      {label}
    </button>
  );
}

function FestivalChip({
  emoji,
  label,
  selected,
  onClick,
}: {
  emoji?: string;
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "h-9 inline-flex items-center gap-1.5 rounded-lg px-4 text-sm font-medium transition-all active:scale-95 border",
        selected
          ? "text-gold-50 bg-gradient-to-b from-gold-500/40 to-gold-700/45 border-gold-300/50 shadow-[inset_0_1px_0_hsla(40,100%,85%,0.2),0_3px_12px_-3px_hsla(40,80%,50%,0.45)]"
          : "text-muted hover:text-gold-100 hover:bg-white/5 border-transparent"
      )}
    >
      {emoji && <span className="text-base leading-none">{emoji}</span>}
      {label}
    </button>
  );
}
