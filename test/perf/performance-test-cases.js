// @ts-nocheck

const examples = [
  {
    name: 'instancing',
    animationLoop: require('../../examples/showcase/instancing/app').default,
    targetFPS: 40
  }
];

export default examples.map(({name, animationLoop, targetFPS}) => {
  return {
    name,
    onInitialize: animationLoop.onInitialize.bind(animationLoop),
    onRender: animationLoop.onRender.bind(animationLoop),
    onFinalize: animationLoop.onFinalize.bind(animationLoop),
    targetFPS
  };
});
