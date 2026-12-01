(globalThis["TURBOPACK"] || (globalThis["TURBOPACK"] = [])).push([typeof document === "object" ? document.currentScript : undefined,
"[project]/app/deck-interaction.ts [app-client] (ecmascript)", ((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "mountDeck",
    ()=>mountDeck
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$vue$2f$dist$2f$vue$2e$runtime$2e$esm$2d$bundler$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/vue/dist/vue.runtime.esm-bundler.js [app-client] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$vue$2f$runtime$2d$dom$2f$dist$2f$runtime$2d$dom$2e$esm$2d$bundler$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/@vue/runtime-dom/dist/runtime-dom.esm-bundler.js [app-client] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$vue$2f$runtime$2d$core$2f$dist$2f$runtime$2d$core$2e$esm$2d$bundler$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$locals$3e$__ = __turbopack_context__.i("[project]/node_modules/@vue/runtime-core/dist/runtime-core.esm-bundler.js [app-client] (ecmascript) <locals>");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$vue$2f$reactivity$2f$dist$2f$reactivity$2e$esm$2d$bundler$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/@vue/reactivity/dist/reactivity.esm-bundler.js [app-client] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$animejs$2f$dist$2f$modules$2f$animation$2f$animation$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/animejs/dist/modules/animation/animation.js [app-client] (ecmascript)");
;
;
function mountDeck(host, materials) {
    const app = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$vue$2f$runtime$2d$dom$2f$dist$2f$runtime$2d$dom$2e$esm$2d$bundler$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$locals$3e$__["createApp"])({
        setup () {
            const index = (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$vue$2f$reactivity$2f$dist$2f$reactivity$2e$esm$2d$bundler$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["ref"])(1);
            const move = (step)=>{
                index.value = (index.value + step + materials.length) % materials.length;
                const target = host.querySelector(".material-copy");
                if (target && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$animejs$2f$dist$2f$modules$2f$animation$2f$animation$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__["animate"])(target, {
                    opacity: [
                        0.55,
                        1
                    ],
                    translateY: [
                        4,
                        0
                    ],
                    duration: 250
                });
            };
            const control = (step, label)=>(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$vue$2f$runtime$2d$core$2f$dist$2f$runtime$2d$core$2e$esm$2d$bundler$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$locals$3e$__["h"])("button", {
                    type: "button",
                    "aria-label": label,
                    title: label,
                    onClick: ()=>move(step)
                }, step < 0 ? "‹" : "›");
            return ()=>(0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$vue$2f$runtime$2d$core$2f$dist$2f$runtime$2d$core$2e$esm$2d$bundler$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$locals$3e$__["h"])("div", {
                    class: "deck-inner"
                }, [
                    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$vue$2f$runtime$2d$core$2f$dist$2f$runtime$2d$core$2e$esm$2d$bundler$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$locals$3e$__["h"])("div", {
                        class: "material-copy",
                        "aria-live": "polite"
                    }, [
                        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$vue$2f$runtime$2d$core$2f$dist$2f$runtime$2d$core$2e$esm$2d$bundler$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$locals$3e$__["h"])("div", {
                            class: "deck-heading"
                        }, materials[index.value].name),
                        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$vue$2f$runtime$2d$core$2f$dist$2f$runtime$2d$core$2e$esm$2d$bundler$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$locals$3e$__["h"])("p", materials[index.value].prep)
                    ]),
                    (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$vue$2f$runtime$2d$core$2f$dist$2f$runtime$2d$core$2e$esm$2d$bundler$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$locals$3e$__["h"])("div", {
                        class: "deck-tools"
                    }, [
                        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$vue$2f$runtime$2d$core$2f$dist$2f$runtime$2d$core$2e$esm$2d$bundler$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$locals$3e$__["h"])("a", {
                            href: "#catalog"
                        }, "Buka katalog"),
                        (0, __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f40$vue$2f$runtime$2d$core$2f$dist$2f$runtime$2d$core$2e$esm$2d$bundler$2e$js__$5b$app$2d$client$5d$__$28$ecmascript$29$__$3c$locals$3e$__["h"])("div", {
                            class: "deck-controls"
                        }, [
                            control(-1, "Material sebelumnya"),
                            control(1, "Material berikutnya")
                        ])
                    ])
                ]);
        }
    });
    app.mount(host);
    return ()=>app.unmount();
}
if (typeof globalThis.$RefreshHelpers$ === 'object' && globalThis.$RefreshHelpers !== null) {
    __turbopack_context__.k.registerExports(__turbopack_context__.m, globalThis.$RefreshHelpers$);
}
}),
]);

//# sourceMappingURL=app_deck-interaction_ts_1t_h-hq._.js.map