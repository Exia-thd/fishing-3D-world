using UnityEngine;
using AbyssalHorizon.Physics;

namespace AbyssalHorizon.Character
{
    public struct AnglerAnimTelemetry
    {
        public Vector3 WorldVelocity;
        public float SpeedNormalized;
        public float LeanAngleDeg;
        public bool IsCrouching;
        public bool IsSliding;
        public bool IsClimbing;
        public bool IsWading;
        public RodClass EquippedRodClass;
        public AnglingPhase AnglingPhase;
        public float CastChargeRatio;
        public Vector3 RodTipPullVector;
    }

    /// <summary>
    /// Interface bridging C# gameplay state into Unity Animator (Locomotion + Upper-Body Overlay / IK),
    /// equivalent to GASP Motion Matching + ALS Overlay Layering from the master architecture.
    /// </summary>
    public interface IAnglerAnimBridge
    {
        void ApplyAnimTelemetry(in AnglerAnimTelemetry telemetry);
    }

    /// <summary>
    /// Procedural stylized angler & 40-segment Elastica rod + fishing line renderer so the vertical slice
    /// looks crisp and responsive immediately out of the box, while also implementing IAnglerAnimBridge
    /// for drop-in replacement with MetaHuman / Mixamo / ActionForge rigs.
    /// </summary>
    public sealed class ProceduralAnglerVisuals : MonoBehaviour, IAnglerAnimBridge
    {
        private Transform _bodyVisual;
        private Transform _rodButtAnchor;
        private LineRenderer _rodRenderer;
        private LineRenderer _lineRenderer;
        private LineRenderer _castArcPreview;
        private Transform _lureVisual;
        private Transform _castSpotMarker;

        public Transform RodButtAnchor => _rodButtAnchor;

        public void BuildProceduralRig(Transform parent)
        {
            _bodyVisual = new GameObject("AnglerVisualRoot").transform;
            _bodyVisual.SetParent(parent, false);

            // Stylized angler silhouette (torso, head, hat, arms)
            var torso = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            torso.name = "Torso";
            torso.transform.SetParent(_bodyVisual, false);
            torso.transform.localPosition = new Vector3(0f, 0.98f, 0f);
            torso.transform.localScale = new Vector3(0.46f, 0.56f, 0.34f);
            Destroy(torso.GetComponent<Collider>());
            SetColor(torso, new Color(0.18f, 0.28f, 0.36f));

            var vest = GameObject.CreatePrimitive(PrimitiveType.Cube);
            vest.name = "FishingVest";
            vest.transform.SetParent(_bodyVisual, false);
            vest.transform.localPosition = new Vector3(0f, 1.08f, 0.02f);
            vest.transform.localScale = new Vector3(0.48f, 0.48f, 0.36f);
            Destroy(vest.GetComponent<Collider>());
            SetColor(vest, new Color(0.32f, 0.36f, 0.25f));

            var head = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            head.name = "Head";
            head.transform.SetParent(_bodyVisual, false);
            head.transform.localPosition = new Vector3(0f, 1.62f, 0f);
            head.transform.localScale = Vector3.one * 0.28f;
            Destroy(head.GetComponent<Collider>());
            SetColor(head, new Color(0.84f, 0.68f, 0.54f));

            var hat = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            hat.name = "BoonieHat";
            hat.transform.SetParent(_bodyVisual, false);
            hat.transform.localPosition = new Vector3(0f, 1.74f, 0f);
            hat.transform.localScale = new Vector3(0.48f, 0.04f, 0.48f);
            Destroy(hat.GetComponent<Collider>());
            SetColor(hat, new Color(0.24f, 0.27f, 0.20f));

            // Rod Butt Anchor at right hand
            _rodButtAnchor = new GameObject("RodButtAnchor").transform;
            _rodButtAnchor.SetParent(_bodyVisual, false);
            _rodButtAnchor.localPosition = new Vector3(0.32f, 1.18f, 0.36f);
            _rodButtAnchor.localRotation = Quaternion.Euler(-38f, 0f, 0f);

            // 40-segment Elastica Rod LineRenderer
            var rodObj = new GameObject("ElasticaRodMesh");
            rodObj.transform.SetParent(_rodButtAnchor, false);
            _rodRenderer = rodObj.AddComponent<LineRenderer>();
            _rodRenderer.useWorldSpace = true;
            _rodRenderer.positionCount = RodElasticaSolver.SegmentCount + 1;
            _rodRenderer.startWidth = 0.024f;
            _rodRenderer.endWidth = 0.005f;
            _rodRenderer.material = CreateUnlitMaterial(new Color(0.14f, 0.14f, 0.18f));
            _rodRenderer.startColor = new Color(0.25f, 0.16f, 0.10f);
            _rodRenderer.endColor = new Color(0.85f, 0.35f, 0.15f);

            // Fishing Line Renderer
            var lineObj = new GameObject("FishingLine");
            lineObj.transform.SetParent(parent, false);
            _lineRenderer = lineObj.AddComponent<LineRenderer>();
            _lineRenderer.useWorldSpace = true;
            _lineRenderer.positionCount = 16;
            _lineRenderer.startWidth = 0.006f;
            _lineRenderer.endWidth = 0.004f;
            _lineRenderer.material = CreateUnlitMaterial(new Color(0.85f, 0.96f, 1.0f, 0.85f));

            // Ballistic Cast Arc Preview (for CR_CastAimOTS)
            var arcObj = new GameObject("CastArcPreview");
            arcObj.transform.SetParent(parent, false);
            _castArcPreview = arcObj.AddComponent<LineRenderer>();
            _castArcPreview.useWorldSpace = true;
            _castArcPreview.positionCount = 32;
            _castArcPreview.startWidth = 0.04f;
            _castArcPreview.endWidth = 0.02f;
            _castArcPreview.material = CreateUnlitMaterial(new Color(0.25f, 0.95f, 0.85f, 0.75f));
            _castArcPreview.enabled = false;

            // Lure visual
            var lureObj = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            lureObj.name = "ActiveLureVisual";
            lureObj.transform.localScale = new Vector3(0.08f, 0.06f, 0.16f);
            Destroy(lureObj.GetComponent<Collider>());
            SetColor(lureObj, new Color(0.95f, 0.32f, 0.18f));
            _lureVisual = lureObj.transform;

            // Naraka Triangular Cast-Spot Marker (Q)
            var markerObj = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            markerObj.name = "TriangularCastSpotMarker";
            markerObj.transform.localScale = new Vector3(0.85f, 0.03f, 0.85f);
            Destroy(markerObj.GetComponent<Collider>());
            SetColor(markerObj, new Color(0.15f, 0.95f, 0.65f));
            markerObj.SetActive(false);
            _castSpotMarker = markerObj.transform;
        }

        public void ApplyAnimTelemetry(in AnglerAnimTelemetry t)
        {
            if (_bodyVisual == null) return;

            // Smooth crouch / slide posture & lean
            float targetScaleY = t.IsSliding ? 0.58f : t.IsCrouching ? 0.72f : 1.0f;
            Vector3 s = _bodyVisual.localScale;
            s.y = Mathf.Lerp(s.y, targetScaleY, Time.deltaTime * 10f);
            _bodyVisual.localScale = s;

            // Dynamic rod butt pitch reacting to charge cast, pump, or fight pull
            float targetPitch = -36f;
            if (t.AnglingPhase == AnglingPhase.ChargingCast)
                targetPitch = Mathf.Lerp(-36f, -125f, t.CastChargeRatio); // wind-up backswing!
            else if (t.AnglingPhase == AnglingPhase.FishHooked)
                targetPitch = -52f;
            else if (t.AnglingPhase == AnglingPhase.LureInWater)
                targetPitch = -22f;

            _rodButtAnchor.localRotation = Quaternion.Slerp(_rodButtAnchor.localRotation, Quaternion.Euler(targetPitch, 0f, 0f), Time.deltaTime * 10f);
        }

        public void UpdateRodAndLineVisuals(in RodElasticaSolver.ElasticaResult elastica, Vector3 lurePos, AnglingPhase phase)
        {
            if (_rodRenderer == null || elastica.LocalPositions == null) return;

            Vector3 buttPos = _rodButtAnchor.position;
            Quaternion buttRot = _rodButtAnchor.rotation;

            for (int i = 0; i < elastica.LocalPositions.Length; i++)
            {
                _rodRenderer.SetPosition(i, buttPos + buttRot * elastica.LocalPositions[i]);
            }

            if (_lureVisual != null)
                _lureVisual.position = lurePos;

            // Render catenary-sagged fishing line from rod tip to lure
            Vector3 tip = elastica.TipWorldPosition;
            float sag = phase == AnglingPhase.FishHooked ? 0.04f : 0.45f;
            for (int i = 0; i < _lineRenderer.positionCount; i++)
            {
                float u = i / (float)(_lineRenderer.positionCount - 1);
                Vector3 p = Vector3.Lerp(tip, lurePos, u);
                p.y -= Mathf.Sin(u * Mathf.PI) * sag * Mathf.Clamp01(Vector3.Distance(tip, lurePos) / 15f);
                _lineRenderer.SetPosition(i, p);
            }
        }

        public void SetCastArcPreview(bool visible, Vector3[] sampledPath)
        {
            if (_castArcPreview == null) return;
            _castArcPreview.enabled = visible && sampledPath != null && sampledPath.Length > 1;
            if (_castArcPreview.enabled)
            {
                _castArcPreview.positionCount = sampledPath.Length;
                _castArcPreview.SetPositions(sampledPath);
            }
        }

        public void SetCastSpotMarker(bool active, Vector3 worldPos)
        {
            if (_castSpotMarker == null) return;
            _castSpotMarker.gameObject.SetActive(active);
            if (active) _castSpotMarker.position = worldPos + Vector3.up * 0.06f;
        }

        private static Material CreateUnlitMaterial(Color color)
        {
            Shader shader = Shader.Find("HDRP/Unlit") ?? Shader.Find("Sprites/Default") ?? Shader.Find("Unlit/Color");
            var mat = new Material(shader);
            mat.color = color;
            return mat;
        }

        private static void SetColor(GameObject go, Color c)
        {
            var r = go.GetComponent<Renderer>();
            if (r == null) return;
            Shader shader = Shader.Find("HDRP/Lit") ?? Shader.Find("Standard") ?? Shader.Find("Unlit/Color");
            var mat = new Material(shader);
            mat.color = c;
            if (mat.HasProperty("_BaseColor")) mat.SetColor("_BaseColor", c);
            r.sharedMaterial = mat;
        }
    }
}
