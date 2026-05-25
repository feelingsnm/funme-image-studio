"use client";

import { useState, type ReactNode } from "react";
import AnimatedShaderHero from "./animated-shader-hero";
import { cn } from "@/lib/utils";

/**
 * 入口门 · 网站开头先展示 shader hero,点「大干一场」淡出后进入主站。
 *
 * 开场动画只在「首次进入」或「整页刷新」时播放;在工作台 ↔ 历史之间用
 * 客户端导航来回切换时不重播。
 * 实现:模块级标志 `hasEnteredThisLoad` 在 SPA 客户端导航期间常驻(JS 模块不重载),
 * 整页刷新时随模块重新加载被重置为 false → 正好匹配「刷新/首次才播」的需求。
 */
let hasEnteredThisLoad = false;

export function LandingGate({ children }: { children: ReactNode }) {
  const [entered, setEntered] = useState(hasEnteredThisLoad);
  const [exiting, setExiting] = useState(false);

  function handleEnter() {
    setExiting(true);
    // 等淡出动画跑完再卸载 hero,释放 WebGL 上下文
    window.setTimeout(() => {
      hasEnteredThisLoad = true; // 标记本次页面加载已进入 → 后续客户端导航不再重播
      setEntered(true);
    }, 700);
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
            headline={{ line1: "Image Studio" }}
            subtitle="任意参考图 + 9 个模块,后台压成 ≤300 token 导演指令,稳定出高质量商业图。"
            primaryCta={{ text: "大干一场", onClick: handleEnter }}
          />
        </div>
      )}
    </>
  );
}
