{ ... }:
let
  dataDrives = {
    programFilesSsd = "507E32D47E32B318";
    steam = "524C612E40789B22";
  };
  mountAtLogin = uuid: {
    id_uuid = uuid;
    ignore = false;
    automount = true;
  };
in
{
  services.udiskie.settings.device_config = dataDrives |> builtins.attrValues |> map mountAtLogin;
}
