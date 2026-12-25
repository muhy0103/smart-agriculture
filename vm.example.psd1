@{
    # Copy to vm.local.psd1. Use an account that already has SSH access.
    User = 'student'
    Address = '192.168.100.128'
    Identity = 'C:\Users\student\.ssh\id_ed25519'
    # Optional: automatically start a powered-off VMware Workstation virtual machine.
    Vmx = ''
    LocalPort = 8080
}
