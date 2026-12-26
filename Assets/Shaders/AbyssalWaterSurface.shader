Shader "AbyssalHorizon/AbyssalWaterSurface"
{
    Properties
    {
        _ShallowColor ("Shallow Color", Color) = (0.18, 0.54, 0.56, 0.82)
        _DeepColor ("Deep Color", Color) = (0.04, 0.18, 0.28, 0.94)
        _FoamColor ("Foam Color", Color) = (0.88, 0.95, 0.98, 1.0)
        _WaveAmplitude ("Wave Amplitude", Float) = 0.16
        _WaveSpeed ("Wave Speed", Float) = 1.4
        _CurrentXZ ("Current Flow XZ", Vector) = (0.4, 0.1, 0, 0)
        _PolarizedGlare ("Polarized Glare Reduction", Range(0, 1)) = 0.0
    }
    SubShader
    {
        Tags { "Queue"="Transparent" "RenderType"="Transparent" }
        Blend SrcAlpha OneMinusSrcAlpha
        ZWrite Off
        Cull Off

        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"

            struct appdata
            {
                float4 vertex : POSITION;
                float2 uv : TEXCOORD0;
            };

            struct v2f
            {
                float4 pos : SV_POSITION;
                float3 worldPos : TEXCOORD0;
                float3 worldNormal : TEXCOORD1;
                float waveHeight : TEXCOORD2;
            };

            fixed4 _ShallowColor;
            fixed4 _DeepColor;
            fixed4 _FoamColor;
            float _WaveAmplitude;
            float _WaveSpeed;
            float4 _CurrentXZ;
            float _PolarizedGlare;

            v2f vert(appdata v)
            {
                v2f o;
                float3 wp = mul(unity_ObjectToWorld, v.vertex).xyz;
                float t = _Time.y * _WaveSpeed;

                // 3-Band Gerstner-inspired swell + agitation + ripple waves
                float w1 = sin(wp.x * 0.18 + wp.z * 0.14 + t * 1.1) * _WaveAmplitude;
                float w2 = sin(wp.x * 0.45 - wp.z * 0.38 + t * 1.9) * (_WaveAmplitude * 0.42);
                float w3 = sin((wp.x + _CurrentXZ.x * _Time.y) * 1.3 + (wp.z + _CurrentXZ.y * _Time.y) * 1.1 + t * 3.1) * (_WaveAmplitude * 0.18);

                float h = w1 + w2 + w3;
                wp.y += h;

                float dx = cos(wp.x * 0.18 + wp.z * 0.14 + t * 1.1) * 0.18 * _WaveAmplitude
                         + cos(wp.x * 0.45 - wp.z * 0.38 + t * 1.9) * 0.45 * (_WaveAmplitude * 0.42);
                float dz = cos(wp.x * 0.18 + wp.z * 0.14 + t * 1.1) * 0.14 * _WaveAmplitude
                         - cos(wp.x * 0.45 - wp.z * 0.38 + t * 1.9) * 0.38 * (_WaveAmplitude * 0.42);

                o.worldPos = wp;
                o.worldNormal = normalize(float3(-dx, 1.0, -dz));
                o.waveHeight = h;
                o.pos = UnityWorldToClipPos(wp);
                return o;
            }

            fixed4 frag(v2f i) : SV_Target
            {
                float3 viewDir = normalize(_WorldSpaceCameraPos - i.worldPos);
                float3 n = normalize(i.worldNormal);
                float3 lightDir = normalize(float3(0.45, 0.78, 0.35));

                float fresnel = pow(1.0 - saturate(dot(viewDir, n)), 3.2);
                // Polarized sunglasses effect in CR_StealthSight / CR_CastAimOTS cuts surface glare!
                fresnel *= lerp(1.0, 0.25, _PolarizedGlare);

                float depthBlend = saturate((i.worldPos.z - 8.0) / 48.0);
                fixed3 waterCol = lerp(_ShallowColor.rgb, _DeepColor.rgb, depthBlend);

                float3 halfVec = normalize(lightDir + viewDir);
                float spec = pow(saturate(dot(n, halfVec)), 96.0) * lerp(0.85, 0.18, _PolarizedGlare);

                float crestFoam = smoothstep(_WaveAmplitude * 0.85, _WaveAmplitude * 1.45, i.waveHeight);
                fixed3 finalCol = waterCol + fresnel * fixed3(0.35, 0.50, 0.62) + spec * fixed3(1.0, 0.96, 0.88);
                finalCol = lerp(finalCol, _FoamColor.rgb, crestFoam * 0.55);

                float alpha = lerp(_ShallowColor.a, _DeepColor.a, depthBlend);
                alpha *= lerp(1.0, 0.72, _PolarizedGlare); // clearer underwater sight-casting!
                return fixed4(finalCol, alpha);
            }
            ENDCG
        }
    }
}
