// 只打包本站用到的 three.js 部分（esbuild 摇树），生成 vendor/three.iife.js，全局变量名 THREE
export {
  WebGLRenderer, WebGLRenderTarget, Scene, PerspectiveCamera, OrthographicCamera, Object3D, Group, Mesh, Points,
  BufferGeometry, InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute, Float32BufferAttribute,
  ShaderMaterial, RawShaderMaterial, SphereGeometry, PlaneGeometry, CylinderGeometry, TorusGeometry, BoxGeometry, IcosahedronGeometry, RingGeometry, CircleGeometry, ConeGeometry, LatheGeometry, TubeGeometry,
  Vector2, Vector3, Vector4, Matrix3, Matrix4, Quaternion, Euler, Color, Box3, Sphere, Plane, Frustum, Ray, Raycaster, CatmullRomCurve3,
  DataTexture, DepthTexture, Texture, CanvasTexture,
  LinearFilter, NearestFilter, LinearMipmapLinearFilter, LinearMipmapNearestFilter, RepeatWrapping, ClampToEdgeWrapping, MirroredRepeatWrapping,
  HalfFloatType, FloatType, UnsignedByteType, UnsignedIntType, UnsignedShortType, UnsignedInt248Type, RGBAFormat, RGFormat, RedFormat, DepthFormat, DepthStencilFormat,
  FrontSide, BackSide, DoubleSide, NoBlending, NormalBlending, AdditiveBlending, CustomBlending, MultiplyBlending,
  AddEquation, OneFactor, ZeroFactor, SrcAlphaFactor, OneMinusSrcAlphaFactor, SrcColorFactor, DstColorFactor, OneMinusSrcColorFactor,
  NoToneMapping, LinearSRGBColorSpace, SRGBColorSpace, NoColorSpace, ColorManagement, MathUtils, DynamicDrawUsage, StreamDrawUsage, StaticDrawUsage, LessEqualDepth, AlwaysDepth, EqualDepth, REVISION
} from 'three/src/Three.js';
