Shader "Universal Render Pipeline/RustCoastalOcean"
{
    Properties
    {
        _ShallowColor ("Shallow Coastal Color", Color) = (0.24, 0.47, 0.56, 1)
        _DeepColor ("Deep Ocean Color", Color) = (0.14, 0.30, 0.42, 1)
        _HorizonColor ("Sky Fresnel Reflection Color", Color) = (0.64, 0.78, 0.88, 1)
        _SunColor ("Sun Specular Color", Color) = (1.0, 0.96, 0.86, 1)
        _NormalMap ("Wave Normal Map", 2D) = "bump" {}
        _WaveScale ("Wave Tiling", Float) = 180.0
        _WaveSpeed ("Wave Speed", Float) = 0.018
        _NormalStrength ("Wave Normal Strength", Range(0.05, 1.5)) = 0.42
        _FresnelPower ("Fresnel Power", Range(1.0, 8.0)) = 3.8
        _Smoothness ("Water Smoothness", Range(0.5, 0.99)) = 0.92
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "RenderPipeline"="UniversalPipeline" "Queue"="Geometry" }
        LOD 300

        Pass
        {
            Name "ForwardLit"
            Tags { "LightMode"="UniversalForward" }

            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fog
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE

            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"

            struct Attributes
            {
                float4 positionOS : POSITION;
                float2 uv : TEXCOORD0;
            };

            struct Varyings
            {
                float4 positionCS : SV_POSITION;
                float3 positionWS : TEXCOORD0;
                float2 uv : TEXCOORD1;
                float fogFactor : TEXCOORD2;
            };

            TEXTURE2D(_NormalMap);
            SAMPLER(sampler_NormalMap);

            CBUFFER_START(UnityPerMaterial)
                float4 _ShallowColor;
                float4 _DeepColor;
                float4 _HorizonColor;
                float4 _SunColor;
                float _WaveScale;
                float _WaveSpeed;
                float _NormalStrength;
                float _FresnelPower;
                float _Smoothness;
            CBUFFER_END

            Varyings vert(Attributes IN)
            {
                Varyings OUT;
                VertexPositionInputs posInputs = GetVertexPositionInputs(IN.positionOS.xyz);
                OUT.positionCS = posInputs.positionCS;
                OUT.positionWS = posInputs.positionWS;
                OUT.uv = IN.uv;
                OUT.fogFactor = ComputeFogFactor(posInputs.positionCS.z);
                return OUT;
            }

            half4 frag(Varyings IN) : SV_Target
            {
                float3 viewDirWS = normalize(GetWorldSpaceViewDir(IN.positionWS));
                float t = _Time.y * _WaveSpeed;

                // Dual-layer scrolling wave normals using world coordinates (zero stretching!)
                float2 wuv1 = IN.positionWS.xz * (_WaveScale * 0.00045) + float2(t, t * 0.62);
                float2 wuv2 = IN.positionWS.xz * (_WaveScale * 0.00082) + float2(-t * 0.78, t * 1.15);
                float3 n1 = UnpackNormalScale(SAMPLE_TEXTURE2D(_NormalMap, sampler_NormalMap, wuv1), _NormalStrength);
                float3 n2 = UnpackNormalScale(SAMPLE_TEXTURE2D(_NormalMap, sampler_NormalMap, wuv2), _NormalStrength * 0.75);
                // Convert tangent-like wave normal to world-space up (+Y)
                float3 normalWS = normalize(float3(n1.x + n2.x, 1.0, n1.y + n2.y));

                // Schlick Fresnel grazing sky reflection (authentic coastal Rust look)
                float ndotv = saturate(dot(normalWS, viewDirWS));
                float fresnel = pow(1.0 - ndotv, _FresnelPower);
                float distFade = saturate(length(IN.positionWS - _WorldSpaceCameraPos) / 1400.0);

                float3 waterBase = lerp(_ShallowColor.rgb, _DeepColor.rgb, saturate(ndotv * 0.85));
                // Sample real HDRI Sky reflection cubemap!
                float3 reflDir = reflect(-viewDirWS, normalWS);
                half3 envRefl = GlossyEnvironmentReflection(reflDir, 1.0 - _Smoothness, 1.0);
                float3 skyBlend = lerp(_HorizonColor.rgb, envRefl, 0.65);

                float3 col = lerp(waterBase, skyBlend, saturate(fresnel * 0.88 + distFade * 0.42));

                // Crisp sun specular sparkle across ripples
                Light mainLight = GetMainLight();
                float3 halfVec = normalize(mainLight.direction + viewDirWS);
                float spec = pow(saturate(dot(normalWS, halfVec)), 320.0) * 1.65;
                float broadSpec = pow(saturate(dot(normalWS, halfVec)), 36.0) * 0.14;
                col += _SunColor.rgb * mainLight.color * (spec + broadSpec);

                // Seamless blend into coastal atmospheric fog
                col = MixFog(col, IN.fogFactor);
                return half4(col, 1.0);
            }
            ENDHLSL
        }
    }
}
