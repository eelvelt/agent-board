# Makes /team available in every project. Run it again after moving this folder.
# To undo it, delete the folder .claude\skills\team in your user folder.
node "$PSScriptRoot\team.mjs" install
exit $LASTEXITCODE
