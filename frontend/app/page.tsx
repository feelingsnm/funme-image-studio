import { TopNav } from "@/components/shell/top-nav";
import { ReferenceUpload } from "@/components/reference/reference-upload";
import { ReferenceLockCard } from "@/components/reference/reference-lock-card";
import { IntentSection } from "@/components/modules/intent-section";
import { ProductDirectionSection } from "@/components/modules/product-direction-section";
import { MomentSection } from "@/components/modules/moment-section";
import { SubjectSection } from "@/components/modules/subject-section";
import { SceneSection } from "@/components/modules/scene-section";
import { CinematicSection } from "@/components/modules/cinematic-section";
import { CopySection } from "@/components/modules/copy-section";
import { AspectSection } from "@/components/modules/aspect-section";
import { AdvancedSection } from "@/components/modules/advanced-section";
import { GenerateButton } from "@/components/result/generate-button";
import { ResultGrid } from "@/components/result/result-grid";
import { PromptInspector } from "@/components/inspector/prompt-inspector";
import { LandingGate } from "@/components/hero/landing-gate";

export default function HomePage() {
  return (
    <LandingGate>
      <TopNav />
      <main className="mx-auto max-w-[1600px] px-6 py-8">
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_640px] gap-6">
          {/* 左:9 模块表单 */}
          <div className="space-y-5">
            {/* 产品上传 + 锁定卡(贯穿整个表单的第一输入) */}
            <section className="space-y-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-gold-100">
                  <span className="text-gold-glow">上传产品图</span>,选择模块,出图
                </h1>
                <p className="mt-1 text-sm text-muted">
                  产品图是第一输入 · 模块只负责选择方向,后台 Compiler 压成 ≤300 token 导演指令
                </p>
              </div>
              <ReferenceUpload />
              <ReferenceLockCard />
            </section>

            {/* 9 模块 */}
            <IntentSection />
            <ProductDirectionSection />
            <MomentSection />
            <SubjectSection />
            <SceneSection />
            <CinematicSection />
            <CopySection />
            <AspectSection />
            <AdvancedSection />

            <GenerateButton />
          </div>

          {/* 右:结果区(桌面端常驻) */}
          <aside className="xl:sticky xl:top-20 xl:self-start">
            <div className="glass flex min-h-[calc(100vh-8rem)] flex-col rounded-2xl p-5">
              {/* 标题居中 */}
              <div className="flex shrink-0 items-center justify-center gap-3">
                <div className="h-px w-12 bg-gradient-to-r from-transparent to-gold-500/60" />
                <h2 className="text-sm font-semibold tracking-[0.25em] text-gold-200">
                  生成结果
                </h2>
                <div className="h-px w-12 bg-gradient-to-r from-gold-500/60 to-transparent" />
              </div>
              {/* 结果内容从顶部往下排,n=8 时自然撑满面板 */}
              <div className="flex flex-1 flex-col items-stretch pt-6">
                <ResultGrid />
              </div>
            </div>
          </aside>
        </div>
      </main>
      <PromptInspector defaultOpen={false} />
    </LandingGate>
  );
}
