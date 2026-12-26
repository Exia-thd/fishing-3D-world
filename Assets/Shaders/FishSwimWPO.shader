Shader "AbyssalHorizon/FishSwimWPO"
{
    Properties
    {
        _BaseColor ("Base Color", Color) = (0.35, 0.58, 0.62, 1)
        _BellyColor ("Belly Color", Color) = (0.85, 0.90, 0.88, 1)
        _SwimSpeed ("Swim Speed", Float) = 6.5
        _SwimAmp ("Tail Wave Amplitude", Float) = 0.14
        _SwimFreq ("Body Wave Frequency", Float) = 4.2
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "Queue"="Geometry" }
        LOD 200

        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #include "UnityCG.cginc"

            struct appdata
            {
                float4 vertex : POSITION;
                float3 normal : NORMAL;
                float4 color  : COLOR; // Red channel: 0.0 at nose -> 1.0 at tail tip (ABZU WPO technique)
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            struct v2f
            {
                float4 pos : SV_POSITION;
                float3 worldNormal : TEXCOORD0;
                float vertGrad : TEXCOORD1;
                float bellyMask : TEXCOORD2;
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };

            fixed4 _BaseColor;
            fixed4 _BellyColor;
            float _SwimSpeed;
            float _SwimAmp;
            float _SwimFreq;

            UNITY_INSTANCING_BUFFER_START(Props)
                UNITY_DEFINE_INSTANCED_PROP(float4, _FishTint)
                UNITY_DEFINE_INSTANCED_PROP(float, _PhaseOffset)
            UNITY_INSTANCING_BUFFER_END(Props)

            v2f vert(appdata v)
            {
                v2f o;
                UNITY_SETUP_INSTANCE_ID(v);
                UNITY_TRANSFER_INSTANCE_ID(v, o);

                float phase = UNITY_ACCESS_INSTANCED_PROP(Props, _PhaseOffset);
                // Nose (Z+) has mask ~0, Tail (Z-) has mask ~1
                float tailMask = v.color.r > 0.001 ? v.color.r : saturate(0.5 - v.vertex.z);
                float wave = sin(_Time.y * _SwimSpeed + phase - tailMask * _SwimFreq) * _SwimAmp * (tailMask * tailMask);

                float4 displaced = v.vertex;
                displaced.x += wave;

                o.pos = UnityObjectToClipPos(displaced);
                o.worldNormal = UnityObjectToWorldNormal(v.normal);
                o.vertGrad = tailMask;
                o.bellyMask = saturate(-v.normal.y * 0.5 + 0.5);
                return o;
            }

            fixed4 frag(v2f i) : SV_Target
            {
                UNITY_SETUP_INSTANCE_ID(i);
                float4 tint = UNITY_ACCESS_INSTANCED_PROP(Props, _FishTint);
                float3 n = normalize(i.worldNormal);
                float ndotl = saturate(dot(n, normalize(float3(0.4, 0.85, 0.3)))) * 0.65 + 0.35;
                fixed3 col = lerp(_BaseColor.rgb * tint.rgb, _BellyColor.rgb, i.bellyMask * 0.65);
                return fixed4(col * ndotl, 1.0);
            }
            ENDCG
        }
    }
    FallBack "Diffuse"
}
