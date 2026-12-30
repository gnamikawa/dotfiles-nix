{ ... }:
{
  xdg.configFile."wireplumber/wireplumber.conf.d/50-streams-follow-the-default.conf".text = ''
    wireplumber.settings = {
      node.stream.restore-target = false
    }
  '';
}
