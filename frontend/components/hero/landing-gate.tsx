"use client";

import { useState, type ReactNode } from "react";
import AnimatedShaderHero from "./animated-shader-hero";
import { cn } from "@/lib/utils";

/**
 * 入口门 · 网站开头先展示 shader hero,点「免费开始」淡出后进入主站。
 * 每次加载都完整展示(不做一次性记忆,避免刷新时「闪过」)。
 */
export function LandingGate({ children }: { children: ReactNode }) {
  const [entered, setEntered] = useState(false);
  const [exiting, setExiting] = useState(false);

  function handleEnter() {
    setExiting(true);
    // 等淡出动画跑完再卸载 hero,释放 WebGL 上下文
    window.setTimeout(() => setEntered(true), 700);
  }

  return (
    <>
      {children}
      {!entered && (
        <div
          className={cn(
            "fixed inset-0 z-50 transition-opacity duration-700",
            exiting && "pointer-events-none opacity-0"
          )}
        >
          <AnimatedShaderHero
            trustBadge={{ text: "参考图驱动 · 导演式 AI 出图" }}
            headline={{ line1: "Funme Image", line2: "Studio" }}
            subtitle="任意参考图 + 9 个模块,后台压成 ≤300 token 导演指令,稳定出高质量商业图。"
            primaryCta={{ text: "免费开始", onClick: handleEnter }}
          />
        </div>
      )}
    </>
  );
}
